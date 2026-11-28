-- Soporte de notificaciones por correo electrónico
alter table customers add column if not exists email text;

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
  ph text := regexp_replace(p_phone, '\D', '', 'g');
  em text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if length(trim(coalesce(p_name, ''))) < 2 or length(ph) < 7 then
    raise exception 'invalid_data';
  end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email';
  end if;
  if not exists (
    select 1 from get_available_slots(p_service, (p_starts at time zone 'America/Bogota')::date) s
    where s.slot = p_starts
  ) then
    raise exception 'slot_unavailable';
  end if;

  insert into customers(full_name, phone, email) values (trim(p_name), ph, em)
    on conflict (phone) do update
      set full_name = excluded.full_name,
          email = coalesce(excluded.email, customers.email)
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

  return new;
end $$;
