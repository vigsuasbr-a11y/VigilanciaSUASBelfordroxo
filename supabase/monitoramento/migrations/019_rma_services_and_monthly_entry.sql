-- Expansão do RMA 2026: serviços separados e base inicial para lançamento mensal.
-- A carga é idempotente: pode ser executada novamente sem duplicar competências.

with form as (
  select id from public.form_versions where code = 'rma-2026-v1'
), groups as (
  select * from (values
    ('rma-atendimentos', 'Atendimentos mensais', 1),
    ('rma-acompanhamentos', 'Famílias em acompanhamento', 2)
  ) as value(code, name, display_order)
)
insert into public.indicator_groups (form_version_id, code, name, source_name, inferred_name, display_order, active)
select form.id, groups.code, groups.name, 'Planilhas RMA 2026', false, groups.display_order, true
from form cross join groups
on conflict (form_version_id, code) do update
set name = excluded.name, source_name = excluded.source_name,
    display_order = excluded.display_order, active = true, updated_at = now();

with form as (select id from public.form_versions where code = 'rma-2026-v1'),
groups as (select id, code from public.indicator_groups where form_version_id = (select id from form)),
definitions (code, display_name, description, unit_of_measure, calculation_type, aggregation, group_code, service_type, metric_type, display_order) as (
  values
    ('rma_2026_quantidade_atendimentos_centro_pop', 'Atendimentos — Centro POP', 'Quantidade mensal de atendimentos realizados pelo Centro POP.', 'atendimentos', 'monthly_flow', 'sum', 'rma-atendimentos', 'centro_pop', 'flow', 2),
    ('rma_2026_familias_paif', 'Famílias em acompanhamento — PAIF', 'Quantidade de famílias em acompanhamento pelo PAIF ao final de cada mês.', 'famílias', 'monthly_stock', 'last_available', 'rma-acompanhamentos', 'cras', 'stock', 10),
    ('rma_2026_familias_paefi', 'Famílias em acompanhamento — PAEFI', 'Quantidade de famílias em acompanhamento pelo PAEFI ao final de cada mês.', 'famílias', 'monthly_stock', 'last_available', 'rma-acompanhamentos', 'creas', 'stock', 11)
)
insert into public.indicators (
  form_version_id, group_id, code, original_name, display_name, description,
  source_metadata, data_type, unit_of_measure, calculation_type,
  annual_aggregation_type, required, accepts_zero, allows_empty,
  allows_not_applicable, minimum_value, display_order, active,
  is_dashboard_featured, dashboard_default_presentation,
  dashboard_card_enabled, dashboard_chart_enabled
)
select form.id, groups.id, d.code, d.display_name, d.display_name, d.description,
  jsonb_build_object('source_type', 'xlsx', 'source_year', 2026,
    'service_type', d.service_type, 'metric_type', d.metric_type,
    'source_files', case d.code
      when 'rma_2026_quantidade_atendimentos_centro_pop' then jsonb_build_array('QUANTIDADE DE ATENDIMENTOS CENTRO POP - 2026.xlsx')
      when 'rma_2026_familias_paif' then jsonb_build_array('QUANTIDADE DE FAMÍLIAS EM ACOMPANHAMENTO PAIF - 2026.xlsx')
      else jsonb_build_array('QUANTIDADE DE FAMÍLIAS EM ACOMPANHAMENTO PAEFI - 2026.xlsx')
    end,
    'entry_policy', 'monthly_manual_or_apps_script',
    'closing_month', 12),
  'integer', d.unit_of_measure, d.calculation_type, d.aggregation,
  true, true, false, false, 0, d.display_order, true, true,
  'cartao_e_serie_historica', true, true
from form cross join definitions d join groups on groups.code = d.group_code
on conflict (form_version_id, code) do update
set display_name = excluded.display_name, description = excluded.description,
    source_metadata = excluded.source_metadata, unit_of_measure = excluded.unit_of_measure,
    calculation_type = excluded.calculation_type, annual_aggregation_type = excluded.annual_aggregation_type,
    is_dashboard_featured = true, active = true, updated_at = now();

-- Dicionário oficial de nomes: a planilha pode dizer XAVANTE, mas o sistema exibe Xavantes.
update public.form_versions
set source_metadata = coalesce(source_metadata, '{}'::jsonb) || jsonb_build_object(
  'canonical_name_mapping', jsonb_build_object(
    'XAVANTE', 'cras-01-xavantes', 'SANTA MARTA', 'cras-02-santa-marta',
    'NOVA AURORA', 'cras-03-nova-aurora', 'LOTE XV', 'cras-04-lote-xv',
    'SHANGRILA', 'cras-05-shangrila', 'BOM PASTOR', 'cras-06-bom-pastor',
    'RONCALLI', 'cras-07-sargento-roncalli', 'SUECIA', 'cras-08-parque-suecia',
    'JARDIM DO IPÊ', 'cras-09-jardim-do-ipe', 'CENTRO', 'cras-10-centro',
    'WONA', 'cras-11-wona', 'BABI', 'cras-12-babi',
    'SANTA TEREZA', 'cras-13-santa-tereza', 'REDENTOR', 'cras-14-jardim-redentor',
    'SÃO JOSÉ', 'cras-15-parque-sao-jose', 'PARQUE AMORIM', 'creas-parque-amorim',
    'SANTA AMELIA', 'creas-santa-amelia', 'CENTRO POP', 'centro-pop-resende'
  )
), updated_at = now()
where code = 'rma-2026-v1';

with source_data (indicator_code, unit_code, source_name, month_values) as (values
  ('rma_2026_quantidade_atendimentos_centro_pop', 'centro-pop-resende', 'CENTRO POP', array[71,85,129,97,132,180,169,220,191,84,122,74]::numeric[]),
  ('rma_2026_familias_paefi', 'creas-resende', 'CENTRO', array[187,191,175,188,190,207,201,203,206,208,0,0]::numeric[]),
  ('rma_2026_familias_paefi', 'creas-parque-amorim', 'PARQUE AMORIM', array[80,78,85,90,90,93,48,47,52,56,0,0]::numeric[]),
  ('rma_2026_familias_paefi', 'creas-santa-amelia', 'SANTA AMELIA', array[111,122,122,122,122,122,122,122,119,119,0,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-01-xavantes', 'XAVANTE', array[305,309,309,309,310,316,316,318,320,110,111,111]::numeric[]),
  ('rma_2026_familias_paif', 'cras-02-santa-marta', 'SANTA MARTA', array[198,197,197,197,197,54,54,55,54,58,58,62]::numeric[]),
  ('rma_2026_familias_paif', 'cras-03-nova-aurora', 'NOVA AURORA', array[83,83,83,83,80,40,40,44,47,47,50,54]::numeric[]),
  ('rma_2026_familias_paif', 'cras-04-lote-xv', 'LOTE XV', array[735,735,735,735,735,735,735,535,130,64,64,64]::numeric[]),
  ('rma_2026_familias_paif', 'cras-05-shangrila', 'SHANGRILA', array[99,101,101,101,101,104,104,169,169,156,158,159]::numeric[]),
  ('rma_2026_familias_paif', 'cras-06-bom-pastor', 'BOM PASTOR', array[398,399,403,402,404,406,406,388,122,132,132,112]::numeric[]),
  ('rma_2026_familias_paif', 'cras-07-sargento-roncalli', 'RONCALLI', array[163,163,163,162,159,159,159,157,158,50,35,36]::numeric[]),
  ('rma_2026_familias_paif', 'cras-08-parque-suecia', 'SUECIA', array[568,405,405,406,406,406,406,40,96,96,128,124]::numeric[]),
  ('rma_2026_familias_paif', 'cras-09-jardim-do-ipe', 'JARDIM DO IPÊ', array[176,176,177,177,178,112,112,156,147,141,107,108]::numeric[]),
  ('rma_2026_familias_paif', 'cras-10-centro', 'CENTRO', array[78,80,92,96,109,181,181,114,115,130,292,292]::numeric[]),
  ('rma_2026_familias_paif', 'cras-11-wona', 'WONA', array[164,166,166,166,211,217,217,223,285,292,44,44]::numeric[]),
  ('rma_2026_familias_paif', 'cras-12-babi', 'BABI', array[292,292,292,256,256,257,257,40,44,44,64,64]::numeric[]),
  ('rma_2026_familias_paif', 'cras-13-santa-tereza', 'SANTA TEREZA', array[106,106,111,111,111,111,111,116,119,62,96,102]::numeric[]),
  ('rma_2026_familias_paif', 'cras-14-jardim-redentor', 'REDENTOR', array[0,0,0,0,0,0,0,0,0,0,0,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-15-parque-sao-jose', 'SÃO JOSÉ', array[0,0,0,0,0,0,0,0,0,0,0,0]::numeric[])
), months as (
  select s.*, m.month_number, m.monthly_value
  from source_data s cross join lateral unnest(s.month_values) with ordinality m(monthly_value, month_number)
), form as (select id from public.form_versions where code = 'rma-2026-v1'),
indicator as (select id, code from public.indicators where form_version_id = (select id from form)),
profile as (select id from public.profiles where lower(email) = lower('araujo.alessandro@outlook.com.br') limit 1)
insert into public.competencies (unit_id, form_version_id, reference_year, reference_month, status, completion_percentage, created_by, updated_by, published_by, published_at, current_publication_version, general_notes)
select u.id, form.id, 2026, months.month_number::integer, 'published', 100, profile.id, profile.id, profile.id, now(), 1,
  format('Importado da planilha %s; nome original: %s. Dezembro permanece em fechamento.', months.indicator_code, months.source_name)
from months join public.units u on u.code = months.unit_code cross join form cross join profile
on conflict (unit_id, form_version_id, reference_year, reference_month) do update
set status = 'published', completion_percentage = 100, updated_by = excluded.updated_by,
    published_by = excluded.published_by, published_at = excluded.published_at,
    current_publication_version = 1, general_notes = excluded.general_notes, updated_at = now();

with source_data (indicator_code, unit_code, source_name, month_values) as (values
  ('rma_2026_quantidade_atendimentos_centro_pop', 'centro-pop-resende', 'CENTRO POP', array[71,85,129,97,132,180,169,220,191,84,122,74]::numeric[]),
  ('rma_2026_familias_paefi', 'creas-resende', 'CENTRO', array[187,191,175,188,190,207,201,203,206,208,0,0]::numeric[]),
  ('rma_2026_familias_paefi', 'creas-parque-amorim', 'PARQUE AMORIM', array[80,78,85,90,90,93,48,47,52,56,0,0]::numeric[]),
  ('rma_2026_familias_paefi', 'creas-santa-amelia', 'SANTA AMELIA', array[111,122,122,122,122,122,122,122,119,119,0,0]::numeric[])
), months as (
  select s.*, m.month_number, m.monthly_value from source_data s cross join lateral unnest(s.month_values) with ordinality m(monthly_value, month_number)
), form as (select id from public.form_versions where code = 'rma-2026-v1'),
indicator as (select id, code from public.indicators where form_version_id = (select id from form)),
profile as (select id from public.profiles where lower(email) = lower('araujo.alessandro@outlook.com.br') limit 1)
insert into public.indicator_values (competency_id, indicator_id, numeric_value, value_status, informed_by, informed_at, updated_by, updated_at)
select c.id, i.id, months.monthly_value, 'informed', profile.id, now(), profile.id, now()
from months join public.units u on u.code = months.unit_code
join public.competencies c on c.unit_id = u.id and c.form_version_id = (select id from form) and c.reference_year = 2026 and c.reference_month = months.month_number::integer
join indicator i on i.code = months.indicator_code cross join profile
on conflict (competency_id, indicator_id) do update set numeric_value = excluded.numeric_value, value_status = 'informed', informed_by = excluded.informed_by, informed_at = excluded.informed_at, updated_by = excluded.updated_by, updated_at = now();

with source_data (unit_code, month_values) as (values
  ('cras-01-xavantes', array[305,309,309,309,310,316,316,318,320,110,111,111]::numeric[]),
  ('cras-02-santa-marta', array[198,197,197,197,197,54,54,55,54,58,58,62]::numeric[]),
  ('cras-03-nova-aurora', array[83,83,83,83,80,40,40,44,47,47,50,54]::numeric[]),
  ('cras-04-lote-xv', array[735,735,735,735,735,735,735,535,130,64,64,64]::numeric[]),
  ('cras-05-shangrila', array[99,101,101,101,101,104,104,169,169,156,158,159]::numeric[]),
  ('cras-06-bom-pastor', array[398,399,403,402,404,406,406,388,122,132,132,112]::numeric[]),
  ('cras-07-sargento-roncalli', array[163,163,163,162,159,159,159,157,158,50,35,36]::numeric[]),
  ('cras-08-parque-suecia', array[568,405,405,406,406,406,406,40,96,96,128,124]::numeric[]),
  ('cras-09-jardim-do-ipe', array[176,176,177,177,178,112,112,156,147,141,107,108]::numeric[]),
  ('cras-10-centro', array[78,80,92,96,109,181,181,114,115,130,292,292]::numeric[]),
  ('cras-11-wona', array[164,166,166,166,211,217,217,223,285,292,44,44]::numeric[]),
  ('cras-12-babi', array[292,292,292,256,256,257,257,40,44,44,64,64]::numeric[]),
  ('cras-13-santa-tereza', array[106,106,111,111,111,111,111,116,119,62,96,102]::numeric[]),
  ('cras-14-jardim-redentor', array[0,0,0,0,0,0,0,0,0,0,0,0]::numeric[]),
  ('cras-15-parque-sao-jose', array[0,0,0,0,0,0,0,0,0,0,0,0]::numeric[])
), months as (
  select s.unit_code, m.month_number, m.monthly_value from source_data s cross join lateral unnest(s.month_values) with ordinality m(monthly_value, month_number)
), form as (select id from public.form_versions where code = 'rma-2026-v1'), indicator as (select id from public.indicators where code = 'rma_2026_familias_paif'), profile as (select id from public.profiles where lower(email) = lower('araujo.alessandro@outlook.com.br') limit 1)
insert into public.indicator_values (competency_id, indicator_id, numeric_value, value_status, informed_by, informed_at, updated_by, updated_at)
select c.id, indicator.id, months.monthly_value, 'informed', profile.id, now(), profile.id, now()
from months join public.units u on u.code = months.unit_code
join public.competencies c on c.unit_id = u.id and c.form_version_id = (select id from form) and c.reference_year = 2026 and c.reference_month = months.month_number::integer
cross join indicator cross join profile
on conflict (competency_id, indicator_id) do update set numeric_value = excluded.numeric_value, value_status = 'informed', informed_by = excluded.informed_by, informed_at = excluded.informed_at, updated_by = excluded.updated_by, updated_at = now();

-- Publica os novos indicadores usando a publicação corrente da competência.
with form as (select id from public.form_versions where code = 'rma-2026-v1'), profile as (select id from public.profiles where lower(email) = lower('araujo.alessandro@outlook.com.br') limit 1)
insert into public.publications (competency_id, version_number, status, published_by, published_at, publication_reason)
select c.id, 1, 'current', profile.id, coalesce(c.published_at, now()), 'Carga inicial dos indicadores RMA por serviço.'
from public.competencies c cross join form cross join profile
where c.form_version_id = form.id
on conflict (competency_id, version_number) do update set status = 'current', published_by = excluded.published_by, published_at = excluded.published_at, publication_reason = excluded.publication_reason;

with form as (select id from public.form_versions where code = 'rma-2026-v1')
insert into public.publication_snapshots (publication_id, competency_id, indicator_id, snapshot_kind, numeric_value, value_status, source_record_id)
select p.id, p.competency_id, iv.indicator_id, 'indicator_value', iv.numeric_value, iv.value_status, iv.id
from public.publications p join public.indicator_values iv on iv.competency_id = p.competency_id
where p.version_number = 1 and p.status = 'current' and p.competency_id in (select id from public.competencies where form_version_id = (select id from form))
  and not exists (select 1 from public.publication_snapshots ps where ps.publication_id = p.id and ps.indicator_id = iv.indicator_id and ps.snapshot_kind = 'indicator_value');

