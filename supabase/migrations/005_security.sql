-- Endurecimiento de seguridad en RPCs y políticas RLS

-- 1. Evitar sobrescritura pública de clientes existentes, limitar longitud de datos y frenar abuso (máx 3 citas activas futuras por teléfono)
create or replace function create_appointment(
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
begin
  if length(nm) < 2 or length(nm) > 120 or length(ph) < 7 or length(ph) > 15 then
    raise exception 'invalid_data';
  end if;
  if em is not null and (length(em) > 254 or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'invalid_email';
  end if;
  if not exists (
    select 1 from get_available_slots(p_service, (p_starts at time zone 'America/Bogota')::date) s
    where s.slot = p_starts
  ) then
    raise exception 'slot_unavailable';
  end if;

  if not is_admin() then
    select count(*) into active_count
    from appointments ap
    join customers c on c.id = ap.customer_id
    where c.phone = ph
      and ap.status in ('pending', 'confirmed')
      and ap.starts_at > now();

    if active_count >= 3 then
      raise exception 'too_many_bookings';
    end if;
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

  return to_jsonb(a);
end $$;

-- 2. Exigir manage_token (o ser admin) al registrar suscripción push de cliente
drop function if exists register_client_push(uuid, text, text, text);
create or replace function register_client_push(
  p_appointment uuid,
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_token uuid default null
)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from appointments
    where id = p_appointment
      and (is_admin() or (p_token is not null and manage_token = p_token))
  ) then
    raise exception 'not_found';
  end if;

  delete from push_subscriptions where endpoint = p_endpoint and appointment_id = p_appointment;
  insert into push_subscriptions(role, appointment_id, endpoint, p256dh, auth)
  values ('client', p_appointment, p_endpoint, p_p256dh, p_auth);
end $$;

-- 3. Ocultar productos no disponibles en lecturas públicas directas
drop policy if exists public_read on products;
create policy public_read on products for select using (available or is_admin());
