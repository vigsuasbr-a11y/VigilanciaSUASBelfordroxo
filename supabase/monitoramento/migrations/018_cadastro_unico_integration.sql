create table if not exists public.cadastro_unico_sync_batches (
  id uuid primary key default gen_random_uuid(),
  source_system text not null default 'google_sheets_cadastro_unico',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  received_count integer not null default 0 check (received_count >= 0),
  accepted_count integer not null default 0 check (accepted_count >= 0),
  rejected_count integer not null default 0 check (rejected_count >= 0),
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists public.cadastro_unico_records (
  id uuid primary key default gen_random_uuid(),
  source_id text not null unique,
  source_system text not null default 'google_sheets_cadastro_unico',
  source_row integer check (source_row is null or source_row > 0),
  source_updated_at timestamptz,
  attended_at timestamptz not null,
  unit_id uuid references public.units(id) on delete set null,
  unit_name text not null,
  procedure_code text not null,
  benefit_status text not null default 'sem_informacao',
  single_person_family boolean,
  received_at timestamptz not null default now(),
  last_sync_batch_id uuid references public.cadastro_unico_sync_batches(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cadastro_unico_records_source_id_not_blank check (length(trim(source_id)) > 0),
  constraint cadastro_unico_records_unit_name_not_blank check (length(trim(unit_name)) > 0),
  constraint cadastro_unico_records_procedure_not_blank check (length(trim(procedure_code)) > 0)
);

create index if not exists cadastro_unico_records_attended_at_idx
  on public.cadastro_unico_records (attended_at);
create index if not exists cadastro_unico_records_unit_name_idx
  on public.cadastro_unico_records (unit_name);
create index if not exists cadastro_unico_records_procedure_idx
  on public.cadastro_unico_records (procedure_code);
create index if not exists cadastro_unico_records_batch_idx
  on public.cadastro_unico_records (last_sync_batch_id);

alter table public.cadastro_unico_sync_batches enable row level security;
alter table public.cadastro_unico_records enable row level security;

drop trigger if exists cadastro_unico_records_set_updated_at on public.cadastro_unico_records;
create trigger cadastro_unico_records_set_updated_at
before update on public.cadastro_unico_records
for each row execute function public.set_updated_at();

revoke all on table public.cadastro_unico_sync_batches from anon, authenticated;
revoke all on table public.cadastro_unico_records from anon, authenticated;
grant all on table public.cadastro_unico_sync_batches to service_role;
grant all on table public.cadastro_unico_records to service_role;

comment on table public.cadastro_unico_records is
  'Registros analiticos do Cadastro Unico. Nao armazena nome, CPF, NIS ou texto pessoal.';
comment on table public.cadastro_unico_sync_batches is
  'Historico tecnico das importacoes do Google Sheets para o Cadastro Unico.';
