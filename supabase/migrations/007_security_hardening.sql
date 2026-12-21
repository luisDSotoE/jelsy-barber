-- Endurecimiento adicional de seguridad, validación de storage y auditoría inmutable

-- 1. Eliminar la sobrecarga antigua de 4 argumentos de create_appointment (001_init.sql)
--    para impedir que se omita el límite de citas y la protección de clientes existentes.
drop function if exists public.create_appointment(uuid, timestamptz, text, text);

-- 2. Endurecer create_appointment:
--    - Tope de 3 citas activas futuras por teléfono Y por correo (si se envía).
--    - Tope anti-ráfaga global para reservas públicas (máx. 15 citas nuevas en 10 minutos).
--    - Devolver solo los campos necesarios (sin customer_id ni notes internos).
create or replace function public.create_appointment(
  p_service uuid,
  p_starts timestamptz,
  p_name text,
  p_phone text,
  p_email text default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  cid uuid;
  a appointments;
  nm text := trim(coalesce(p_name, ''));
  ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  em text := nullif(lower(trim(coalesce(p_email, ''))), '');
  active_count int;
  recent_count int;
begin
  if length(nm) < 2 or length(nm) > 120 or length(ph) < 7 or length(ph) > 15 then
    raise exception 'invalid_data';
  end if;
  if em is not null and (length(em) > 254 or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'invalid_email';
  end if;

  if not is_admin() then
    -- Freno anti-automatización / ráfaga de reservas falsas
    select count(*) into recent_count
    from appointments
    where created_at > now() - interval '10 minutes';

    if recent_count >= 15 then
      raise exception 'too_many_requests';
    end if;

    select count(*) into active_count
    from appointments ap
    join customers c on c.id = ap.customer_id
    where (c.phone = ph or (em is not null and c.email = em))
      and ap.status in ('pending', 'confirmed')
      and ap.starts_at > now();

    if active_count >= 3 then
      raise exception 'too_many_bookings';
    end if;
  end if;

  if not exists (
    select 1 from get_available_slots(p_service, (p_starts at time zone 'America/Bogota')::date) s
    where s.slot = p_starts
  ) then
    raise exception 'slot_unavailable';
  end if;

  insert into customers(full_name, phone, email) values (nm, ph, em)
    on conflict (phone) do update
      set full_name = case when is_admin() then excluded.full_name else customers.full_name end,
          email = case
            when is_admin() then coalesce(excluded.email, customers.email)
            else coalesce(customers.email, excluded.email)
          end
    returning id into cid;

  begin
    insert into appointments(customer_id, service_id, starts_at, status)
    values (cid, p_service, p_starts, case when is_admin() then 'confirmed' else 'pending' end)
    returning * into a;
  exception when exclusion_violation then
    raise exception 'slot_unavailable';
  end;

  return jsonb_build_object(
    'id', a.id,
    'service_id', a.service_id,
    'starts_at', a.starts_at,
    'ends_at', a.ends_at,
    'price', a.price,
    'status', a.status,
    'manage_token', a.manage_token
  );
end $$;

-- 3. Endurecer register_client_push: validar URL HTTPS pública, longitudes y tope por cita
create or replace function public.register_client_push(
  p_appointment uuid,
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_token uuid default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  ep text := trim(coalesce(p_endpoint, ''));
  k_p256dh text := trim(coalesce(p_p256dh, ''));
  k_auth text := trim(coalesce(p_auth, ''));
  sub_count int;
begin
  if length(ep) < 12 or length(ep) > 2048
     or ep !~* '^https://[^/\s]+'
     or ep ~* '^https://(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.|\[::1\])'
     or length(k_p256dh) < 16 or length(k_p256dh) > 512
     or length(k_auth) < 8 or length(k_auth) > 256 then
    raise exception 'invalid_push';
  end if;

  if not exists (
    select 1 from appointments
    where id = p_appointment
      and (is_admin() or (p_token is not null and manage_token = p_token))
  ) then
    raise exception 'not_found';
  end if;

  delete from push_subscriptions where endpoint = ep and appointment_id = p_appointment;

  select count(*) into sub_count
  from push_subscriptions
  where appointment_id = p_appointment;

  if sub_count >= 5 then
    raise exception 'too_many_requests';
  end if;

  insert into push_subscriptions(role, appointment_id, endpoint, p256dh, auth)
  values ('client', p_appointment, ep, k_p256dh, k_auth);
end $$;

-- 4. Restringir tamaño (5 MB) y tipos MIME permitidos (solo imágenes raster) en el bucket media
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
where id = 'media';

-- 5. Auditoría inmutable (solo lectura para admins) con detalle old_data / new_data y más tablas
alter table audit_logs add column if not exists old_data jsonb;
alter table audit_logs add column if not exists new_data jsonb;

drop policy if exists admin_all on audit_logs;
drop policy if exists admin_read on audit_logs;
create policy admin_read on audit_logs for select using (is_admin());

create or replace function public.log_audit_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rid text;
  old_row jsonb;
  new_row jsonb;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    old_row := to_jsonb(old) - 'manage_token';
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    new_row := to_jsonb(new) - 'manage_token';
  end if;

  rid := coalesce(
    case when tg_op = 'DELETE' then old_row->>'id' else new_row->>'id' end,
    case when tg_op = 'DELETE' then old_row->>'day' else new_row->>'day' end,
    ''
  );

  insert into audit_logs(actor_id, table_name, action, record_id, old_data, new_data)
  values (auth.uid(), tg_table_name, tg_op, rid, old_row, new_row);

  return coalesce(new, old);
end $$;

drop trigger if exists trg_audit_customers on customers;
create trigger trg_audit_customers after insert or update or delete on customers
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_profiles on profiles;
create trigger trg_audit_profiles after insert or update or delete on profiles
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_business_settings on business_settings;
create trigger trg_audit_business_settings after insert or update or delete on business_settings
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_products on products;
create trigger trg_audit_products after insert or update or delete on products
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_business_hours on business_hours;
create trigger trg_audit_business_hours after insert or update or delete on business_hours
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_special_hours on special_hours;
create trigger trg_audit_special_hours after insert or update or delete on special_hours
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_blocked_times on blocked_times;
create trigger trg_audit_blocked_times after insert or update or delete on blocked_times
  for each row execute function log_audit_event();
