alter table public.cadastro_unico_records
  add column if not exists reason text;

comment on column public.cadastro_unico_records.reason is
  'Motivo informado na aba Registro de Reversão. Não armazena CPF, NIS ou nome pessoal.';
