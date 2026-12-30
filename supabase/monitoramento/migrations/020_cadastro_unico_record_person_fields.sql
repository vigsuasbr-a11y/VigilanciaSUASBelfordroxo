alter table public.cadastro_unico_records
  add column if not exists person_name text,
  add column if not exists person_cpf text,
  add column if not exists person_nis text,
  add column if not exists attendant_name text;

comment on column public.cadastro_unico_records.person_name is
  'Nome do responsável familiar atendido, restrito à Central de Registros.';
comment on column public.cadastro_unico_records.person_cpf is
  'CPF do responsável familiar atendido, restrito à Central de Registros.';
comment on column public.cadastro_unico_records.person_nis is
  'NIS do responsável familiar atendido, restrito à Central de Registros.';
comment on column public.cadastro_unico_records.attendant_name is
  'Nome do administrativo ou técnico que realizou o atendimento.';
