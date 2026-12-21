-- Registro de auditoría (quién creó, modificó o eliminó registros clave)
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users on delete set null,
  table_name text not null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  record_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on audit_logs (created_at desc);

alter table audit_logs enable row level security;
drop policy if exists admin_all on audit_logs;
create policy admin_all on audit_logs for all using (is_admin()) with check (is_admin());

create or replace function log_audit_event() returns trigger language plpgsql security definer set search_path = public as $$
declare rid text;
begin
  rid := coalesce((case when tg_op = 'DELETE' then old.id::text else new.id::text end), '');
  insert into audit_logs(actor_id, table_name, action, record_id)
  values (auth.uid(), tg_table_name, tg_op, rid);
  return coalesce(new, old);
end $$;

drop trigger if exists trg_audit_appointments on appointments;
create trigger trg_audit_appointments after insert or update or delete on appointments
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_payments on payments;
create trigger trg_audit_payments after insert or update or delete on payments
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_services on services;
create trigger trg_audit_services after insert or update or delete on services
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_expenses on expenses;
create trigger trg_audit_expenses after insert or update or delete on expenses
  for each row execute function log_audit_event();
