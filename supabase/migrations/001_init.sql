-- Jelsy Barber · esquema inicial. Ejecutar en Supabase > SQL Editor (o `supabase db push`).
create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- ───────── Tablas ─────────
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql security definer stable set search_path = public as
$$ select coalesce((select is_admin from profiles where id = auth.uid()), false) $$;

create table business_settings (
  id int primary key default 1 check (id = 1),
  tagline text, about text, whatsapp text, address text, schedule_text text,
  instagram text, facebook text, tiktok text
);
insert into business_settings(id) values (1);

create table customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null unique,
  created_at timestamptz not null default now()
);

create table services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price int not null check (price >= 0),
  sunday_price int check (sunday_price >= 0),
  duration_min int not null check (duration_min > 0),
  active boolean not null default true,
  sort int not null default 0
);

create table appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id),
  service_id uuid not null references services(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price int not null,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','completed','no_show')),
  notes text,
  created_at timestamptz not null default now(),
  -- Garantía en PostgreSQL contra reservas superpuestas (incluso simultáneas)
  constraint no_overlap exclude using gist (tstzrange(starts_at, ends_at) with &&)
    where (status in ('pending','confirmed'))
);
create index on appointments (starts_at);
create index on appointments (customer_id);

create table business_hours (
  id serial primary key,
  weekday int not null unique check (weekday between 0 and 6), -- 0 = domingo
  open_time time, close_time time, break_start time, break_end time,
  active boolean not null default false
);
insert into business_hours(weekday) select generate_series(0,6); -- pendientes de configurar

create table special_hours (
  day date primary key,
  closed boolean not null default false,
  open_time time, close_time time, break_start time, break_end time,
  note text
);

create table blocked_times (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  reason text
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references appointments(id) on delete cascade,
  amount int not null check (amount >= 0),
  method text not null check (method in ('efectivo','transferencia','otro')),
  paid_at timestamptz not null default now()
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  description text not null,
  amount int not null check (amount >= 0),
  spent_on date not null default current_date
);

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null, description text, image_url text,
  price int check (price >= 0),
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table gallery (
  id uuid primary key default gen_random_uuid(),
  image_url text not null, caption text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('admin','client')),
  user_id uuid references auth.users on delete cascade,
  appointment_id uuid references appointments(id) on delete cascade,
  endpoint text not null, p256dh text not null, auth text not null,
  created_at timestamptz not null default now()
);
create index on push_subscriptions (endpoint);
create index on push_subscriptions (appointment_id);

create table notification_settings (
  user_id uuid primary key references auth.users on delete cascade,
  reminders_enabled boolean not null default true
);

create table notification_queue (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  recipient text not null check (recipient in ('admin','client')),
  kind text not null default 'reminder_60',
  run_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','sent','failed','cancelled')),
  attempts int not null default 0,
  message text,
  error text,
  sent_at timestamptz
);
create unique index uq_queue_pending on notification_queue (appointment_id, recipient, kind) where status = 'pending';
create index on notification_queue (status, run_at);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete cascade,
  recipient text not null,
  title text, body text,
  created_at timestamptz not null default now()
);

-- ───────── Triggers de citas ─────────
create or replace function appt_before() returns trigger language plpgsql as $$
declare d int; p int; sp int;
begin
  select duration_min, price, sunday_price into d, p, sp from services where id = new.service_id;
  new.ends_at := new.starts_at + make_interval(mins => d);
  if tg_op = 'INSERT' and new.price is null then
    new.price := case when extract(dow from new.starts_at at time zone 'America/Bogota') = 0 and sp is not null then sp else p end;
  end if;
  return new;
end $$;
create trigger trg_appt_before before insert or update of starts_at, service_id on appointments
  for each row execute function appt_before();

create or replace function appt_after() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    update notification_queue set status = 'cancelled' where appointment_id = new.id and status = 'pending' and kind = 'reminder_60';
  end if;
  if new.status in ('pending','confirmed') and new.starts_at > now() then
    insert into notification_queue(appointment_id, recipient, kind, run_at)
    select new.id, r, 'reminder_60', greatest(now(), new.starts_at - interval '60 minutes')
    from unnest(array['admin','client']) r
    on conflict do nothing;
  end if;
  if tg_op = 'INSERT' then
    insert into notification_queue(appointment_id, recipient, kind, run_at) values (new.id, 'admin', 'new_booking', now());
    insert into notifications(appointment_id, recipient, title, body) values (new.id, 'admin', 'Nueva cita', 'Se registró una nueva cita');
  end if;
  return new;
end $$;
create trigger trg_appt_after after insert or update of starts_at, status on appointments
  for each row execute function appt_after();

-- ───────── Disponibilidad (validada en backend) ─────────
create or replace function get_available_slots(p_service uuid, p_date date)
returns table(slot timestamptz) language plpgsql stable security definer set search_path = public as $$
declare dur int; h record; sh record; o time; c time; bs time; be time;
begin
  select duration_min into dur from services where id = p_service and active;
  if dur is null then return; end if;
  select * into sh from special_hours where day = p_date;
  if found then
    if sh.closed then return; end if;
    o := sh.open_time; c := sh.close_time; bs := sh.break_start; be := sh.break_end;
  else
    select * into h from business_hours where weekday = extract(dow from p_date)::int and active;
    if not found then return; end if;
    o := h.open_time; c := h.close_time; bs := h.break_start; be := h.break_end;
  end if;
  if o is null or c is null then return; end if;
  return query
  select (g at time zone 'America/Bogota')
  from generate_series(p_date + o, p_date + c - make_interval(mins => dur), make_interval(mins => dur)) g
  where (g at time zone 'America/Bogota') > now()
    and not (bs is not null and be is not null and g < p_date + be and g + make_interval(mins => dur) > p_date + bs)
    and not exists (select 1 from appointments a
      where a.status in ('pending','confirmed')
        and tstzrange(a.starts_at, a.ends_at) && tstzrange(g at time zone 'America/Bogota', (g + make_interval(mins => dur)) at time zone 'America/Bogota'))
    and not exists (select 1 from blocked_times b
      where tstzrange(b.starts_at, b.ends_at) && tstzrange(g at time zone 'America/Bogota', (g + make_interval(mins => dur)) at time zone 'America/Bogota'))
  order by 1;
end $$;

create or replace function create_appointment(p_service uuid, p_starts timestamptz, p_name text, p_phone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cid uuid; a appointments; ph text := regexp_replace(p_phone, '\D', '', 'g');
begin
  if length(trim(coalesce(p_name,''))) < 2 or length(ph) < 7 then raise exception 'invalid_data'; end if;
  if not exists (select 1 from get_available_slots(p_service, (p_starts at time zone 'America/Bogota')::date) s where s.slot = p_starts) then
    raise exception 'slot_unavailable';
  end if;
  insert into customers(full_name, phone) values (trim(p_name), ph)
    on conflict (phone) do update set full_name = excluded.full_name returning id into cid;
  begin
    insert into appointments(customer_id, service_id, starts_at, status)
    values (cid, p_service, p_starts, case when is_admin() then 'confirmed' else 'pending' end)
    returning * into a;
  exception when exclusion_violation then
    raise exception 'slot_unavailable';
  end;
  return to_jsonb(a);
end $$;

create or replace function complete_appointment(p_appointment uuid, p_amount int, p_method text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_amount < 0 or p_method not in ('efectivo','transferencia','otro') then raise exception 'invalid_data'; end if;
  insert into payments(appointment_id, amount, method) values (p_appointment, p_amount, p_method);
  update appointments set status = 'completed' where id = p_appointment;
end $$;

create or replace function register_client_push(p_appointment uuid, p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from appointments where id = p_appointment) then raise exception 'not_found'; end if;
  delete from push_subscriptions where endpoint = p_endpoint and appointment_id = p_appointment;
  insert into push_subscriptions(role, appointment_id, endpoint, p256dh, auth) values ('client', p_appointment, p_endpoint, p_p256dh, p_auth);
end $$;

-- ───────── RLS ─────────
do $$ declare t text; begin
  foreach t in array array['profiles','business_settings','customers','services','appointments','business_hours','special_hours',
    'blocked_times','payments','expenses','products','gallery','push_subscriptions','notification_settings','notification_queue','notifications']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy admin_all on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

create policy own_profile on profiles for select using (id = auth.uid());
create policy public_read on services for select using (active);
create policy public_read on products for select using (true);
create policy public_read on gallery for select using (true);
create policy public_read on business_settings for select using (true);
create policy public_read on business_hours for select using (true);
create policy public_read on special_hours for select using (true);
-- Clientes anónimos NO leen citas, clientes ni pagos: solo usan las funciones RPC de arriba.

-- ───────── Storage (fotos de galería y productos) ─────────
insert into storage.buckets(id, name, public) values ('media', 'media', true) on conflict do nothing;
create policy "media lectura publica" on storage.objects for select using (bucket_id = 'media');
create policy "media escritura admin" on storage.objects for all
  using (bucket_id = 'media' and is_admin()) with check (bucket_id = 'media' and is_admin());

-- ───────── Datos iniciales: los 4 servicios ─────────
insert into services(name, description, price, duration_min, sort) values
 ('Corte de cabello', 'Incluye mascarilla.', 12000, 45, 1),
 ('Corte + pigmento', 'Incluye mascarilla.', 15000, 45, 2),
 ('Corte + barba', 'Incluye mascarilla.', 15000, 45, 3),
 ('Corte + barba + pigmento', 'Incluye mascarilla.', 18000, 45, 4);
