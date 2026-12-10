alter table public.funcionarios
  add column if not exists cep text,
  add column if not exists bairro text,
  add column if not exists estado text,
  add column if not exists cidade text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists setor_categoria text,
  add column if not exists documento_funcional text,
  add column if not exists cedido_origem text,
  add column if not exists cedido_destino text,
  add column if not exists inadh_inicio date,
  add column if not exists inadh_fim date;

create table if not exists public.funcionario_ausencias (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references public.funcionarios(id) on delete cascade,
  tipo text not null check (tipo in (
    'ferias', 'premio', 'saude', 'sem_vencimentos', 'maternidade',
    'nojo', 'matrimonio', 'paternidade', 'saude_familiar'
  )),
  inicio date not null,
  fim date not null check (fim >= inicio),
  aquisitivo_inicio date,
  aquisitivo_fim date check (aquisitivo_fim >= aquisitivo_inicio),
  created_at timestamptz not null default now(),
  unique (funcionario_id, tipo, inicio, fim)
);

alter table public.funcionario_ausencias enable row level security;
grant select, insert on public.funcionario_ausencias to authenticated;

drop policy if exists funcionario_ausencias_read on public.funcionario_ausencias;
create policy funcionario_ausencias_read on public.funcionario_ausencias
for select to authenticated using ((select public.is_operador_or_admin()));

drop policy if exists funcionario_ausencias_insert on public.funcionario_ausencias;
create policy funcionario_ausencias_insert on public.funcionario_ausencias
for insert to authenticated with check ((select public.is_operador_or_admin()));
