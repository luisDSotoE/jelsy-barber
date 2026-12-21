-- Separación de funciones y mínimo privilegio: roles 'owner' (dueño) y 'barber' (barbero)

-- 1. Columna role en profiles (seguro por defecto: 'barber'; admins actuales pasan a 'owner')
alter table public.profiles
  add column if not exists role text not null default 'barber'
  check (role in ('owner', 'barber'));

update public.profiles
set role = 'owner'
where is_admin = true;

-- 2. Función auxiliar is_owner()
create or replace function public.is_owner() returns boolean
language sql security definer stable set search_path = public as
$$ select coalesce((select is_admin and role = 'owner' from public.profiles where id = auth.uid()), false) $$;

-- 3. Políticas solo-dueño para tablas administrativas, catálogo, configuración y finanzas
do $$ declare t text; begin
  foreach t in array array[
    'profiles',
    'business_settings',
    'services',
    'products',
    'gallery',
    'business_hours',
    'special_hours',
    'blocked_times',
    'payments',
    'expenses'
  ]
  loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format('create policy owner_all on public.%I for all using (is_owner()) with check (is_owner())', t);
  end loop;
end $$;

-- Permitir que barberos lean servicios inactivos (historial de citas) y bloqueos
drop policy if exists staff_read on public.services;
create policy staff_read on public.services for select using (is_admin());

drop policy if exists staff_read on public.blocked_times;
create policy staff_read on public.blocked_times for select using (is_admin());

-- 4. Separación de funciones en citas y clientes:
--    Barberos operan (leer/crear/actualizar), solo el dueño puede eliminar definitivamente.
do $$ declare t text; begin
  foreach t in array array['appointments', 'customers']
  loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('drop policy if exists staff_select on public.%I', t);
    execute format('drop policy if exists staff_insert on public.%I', t);
    execute format('drop policy if exists staff_update on public.%I', t);
    execute format('drop policy if exists owner_delete on public.%I', t);
    execute format('create policy staff_select on public.%I for select using (is_admin())', t);
    execute format('create policy staff_insert on public.%I for insert with check (is_admin())', t);
    execute format('create policy staff_update on public.%I for update using (is_admin()) with check (is_admin())', t);
    execute format('create policy owner_delete on public.%I for delete using (is_owner())', t);
  end loop;
end $$;

-- 5. Notificaciones personales por usuario (cada miembro del staff gestiona solo sus propias suscripciones)
drop policy if exists admin_all on public.push_subscriptions;
drop policy if exists owner_all on public.push_subscriptions;
drop policy if exists staff_own on public.push_subscriptions;
create policy owner_all on public.push_subscriptions for all using (is_owner()) with check (is_owner());
create policy staff_own on public.push_subscriptions for all
  using (is_admin() and user_id = auth.uid())
  with check (is_admin() and user_id = auth.uid());

drop policy if exists admin_all on public.notification_settings;
drop policy if exists owner_all on public.notification_settings;
drop policy if exists staff_own on public.notification_settings;
create policy owner_all on public.notification_settings for all using (is_owner()) with check (is_owner());
create policy staff_own on public.notification_settings for all
  using (is_admin() and user_id = auth.uid())
  with check (is_admin() and user_id = auth.uid());

-- 6. Logs de auditoría: solo lectura para dueños (inmutable)
drop policy if exists admin_all on public.audit_logs;
drop policy if exists admin_read on public.audit_logs;
drop policy if exists owner_read on public.audit_logs;
create policy owner_read on public.audit_logs for select using (is_owner());

-- 7. Storage (bucket media): escritura reservada al dueño
drop policy if exists "media escritura admin" on storage.objects;
drop policy if exists "media escritura owner" on storage.objects;
create policy "media escritura owner" on storage.objects for all
  using (bucket_id = 'media' and is_owner())
  with check (bucket_id = 'media' and is_owner());
