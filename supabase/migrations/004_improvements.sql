-- Mejoras de integridad, notificaciones de estado y gestión de cita por el cliente

-- 1. Token seguro por cita para que el cliente consulte o cancele desde su enlace
alter table appointments
  add column if not exists manage_token uuid not null default gen_random_uuid();

-- 2. Cascada al eliminar un cliente (borra sus citas y pagos automáticamente)
alter table appointments
  drop constraint if exists appointments_customer_id_fkey;

alter table appointments
  add constraint appointments_customer_id_fkey
  foreign key (customer_id) references customers(id) on delete cascade;

-- 3. Trigger actualizado: también notifica al cliente cuando se confirma o cancela su cita
create or replace function appt_after() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    update notification_queue set status = 'cancelled'
    where appointment_id = new.id and status = 'pending' and kind = 'reminder_60';
  end if;

  if new.status in ('pending', 'confirmed') and new.starts_at > now() then
    insert into notification_queue(appointment_id, recipient, kind, run_at)
    select new.id, r, 'reminder_60', greatest(now(), new.starts_at - interval '60 minutes')
    from unnest(array['admin', 'client']) r
    on conflict do nothing;
  end if;

  if tg_op = 'INSERT' then
    insert into notification_queue(appointment_id, recipient, kind, run_at)
    values (new.id, 'admin', 'new_booking', now())
    on conflict do nothing;

    insert into notification_queue(appointment_id, recipient, kind, run_at)
    values (new.id, 'client', 'new_booking', now())
    on conflict do nothing;

    insert into notifications(appointment_id, recipient, title, body)
    values (new.id, 'admin', 'Nueva cita', 'Se registró una nueva cita');
  end if;

  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    if new.status = 'confirmed' then
      insert into notification_queue(appointment_id, recipient, kind, run_at)
      values (new.id, 'client', 'booking_confirmed', now())
      on conflict do nothing;
    elsif new.status = 'cancelled' then
      insert into notification_queue(appointment_id, recipient, kind, run_at)
      values (new.id, 'client', 'booking_cancelled', now())
      on conflict do nothing;

      insert into notification_queue(appointment_id, recipient, kind, run_at)
      values (new.id, 'admin', 'booking_cancelled', now())
      on conflict do nothing;
    end if;
  end if;

  return new;
end $$;

-- 4. RPC públicas (autenticadas por id + manage_token) para que el cliente consulte o cancele su cita
create or replace function get_client_appointment(p_id uuid, p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  select jsonb_build_object(
    'id', a.id,
    'starts_at', a.starts_at,
    'ends_at', a.ends_at,
    'price', a.price,
    'status', a.status,
    'service_name', s.name,
    'duration_min', s.duration_min,
    'customer_name', c.full_name
  ) into res
  from appointments a
  join services s on s.id = a.service_id
  join customers c on c.id = a.customer_id
  where a.id = p_id and a.manage_token = p_token;

  if res is null then raise exception 'not_found'; end if;
  return res;
end $$;

create or replace function cancel_client_appointment(p_id uuid, p_token uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a appointments;
begin
  select * into a from appointments where id = p_id and manage_token = p_token;
  if not found then raise exception 'not_found'; end if;
  if a.status not in ('pending', 'confirmed') then raise exception 'cannot_cancel'; end if;
  if a.starts_at <= now() then raise exception 'past_appointment'; end if;

  update appointments set status = 'cancelled' where id = p_id;
  return get_client_appointment(p_id, p_token);
end $$;
