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
    ('rma_2026_quantidade_atendimentos_cras', 'Atendimentos — CRAS', 'Quantidade mensal de atendimentos realizados pelos CRAS.', 'atendimentos', 'monthly_flow', 'sum', 'rma-atendimentos', 'cras', 'flow', 1),
    ('rma_2026_quantidade_atendimentos_creas', 'Atendimentos — CREAS', 'Quantidade mensal de atendimentos realizados pelos CREAS.', 'atendimentos', 'monthly_flow', 'sum', 'rma-atendimentos', 'creas', 'flow', 2),
    ('rma_2026_quantidade_atendimentos_centro_pop', 'Atendimentos — Centro POP', 'Quantidade mensal de atendimentos realizados pelo Centro POP.', 'atendimentos', 'monthly_flow', 'sum', 'rma-atendimentos', 'centro_pop', 'flow', 3),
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
      when 'rma_2026_quantidade_atendimentos_cras' then jsonb_build_array('QUANTIDADE DE ATENDIMENTOS CRAS - 2026.xlsx')
      when 'rma_2026_quantidade_atendimentos_creas' then jsonb_build_array('QUANTIDADE DE ATENDIMENTOS CREAS - 2026.xlsx')
      when 'rma_2026_quantidade_atendimentos_centro_pop' then jsonb_build_array('QUANTIDADE DE ATENDIMENTOS CENTRO POP - 2026.xlsx')
      when 'rma_2026_familias_paif' then jsonb_build_array('QUANTIDADE DE FAMÍLIAS EM ACOMPANHAMENTO PAIF - 2026.xlsx')
      else jsonb_build_array('QUANTIDADE DE FAMÍLIAS EM ACOMPANHAMENTO PAEFI - 2026.xlsx')
    end,
    'entry_policy', 'monthly_manual_or_apps_script',
    'closing_month', 12),
  'integer', d.unit_of_measure, d.calculation_type::public.indicator_calculation_type, d.aggregation::public.annual_aggregation_type,
  true, true, false, false, 0, d.display_order, true, true,
  'cartao_e_serie_historica', true, true
from form cross join definitions d join groups on groups.code = d.group_code
on conflict (form_version_id, code) do update
set display_name = excluded.display_name, description = excluded.description,
    source_metadata = excluded.source_metadata, unit_of_measure = excluded.unit_of_measure,
    calculation_type = excluded.calculation_type, annual_aggregation_type = excluded.annual_aggregation_type,
    is_dashboard_featured = true, active = true, updated_at = now();

-- O indicador genérico anterior foi substituído pelos indicadores separados por serviço.
update public.indicators i
set active = false, updated_at = now()
from public.form_versions f
where i.form_version_id = f.id
  and f.code = 'rma-2026-v1'
  and i.code = 'rma_2026_quantidade_atendimentos';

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
)
where code = 'rma-2026-v1';

-- Garante competências mensais para unidades que ainda não possuíam histórico
-- nessa versão do formulário. Não atualiza registros já publicados.
with units_to_seed (unit_code) as (values
  ('centro-pop-resende'), ('creas-resende'), ('creas-parque-amorim'), ('creas-santa-amelia'),
  ('cras-01-xavantes'), ('cras-02-santa-marta'), ('cras-03-nova-aurora'), ('cras-04-lote-xv'),
  ('cras-05-shangrila'), ('cras-06-bom-pastor'), ('cras-07-sargento-roncalli'), ('cras-08-parque-suecia'),
  ('cras-09-jardim-do-ipe'), ('cras-10-centro'), ('cras-11-wona'), ('cras-12-babi'),
  ('cras-13-santa-tereza'), ('cras-14-jardim-redentor'), ('cras-15-parque-sao-jose')
), months as (
  select generate_series(1, 12)::integer as reference_month
), form as (
  select id from public.form_versions where code = 'rma-2026-v1'
), profile as (
  select id from public.profiles where lower(email) = lower('araujo.alessandro@outlook.com.br') limit 1
)
insert into public.competencies (
  unit_id, form_version_id, reference_year, reference_month, status,
  completion_percentage, created_by, updated_by, published_by, published_at,
  current_publication_version, general_notes
)
select u.id, form.id, 2026, months.reference_month, 'published', 100,
  profile.id, profile.id, profile.id, now(), 1,
  'Carga inicial dos dados RMA 2026; dezembro permanece em fechamento.'
from units_to_seed seed
join public.units u on u.code = seed.unit_code
cross join months
cross join form
cross join profile
on conflict (unit_id, form_version_id, reference_year, reference_month) do nothing;

-- Publica os novos indicadores usando a publicação corrente da competência.
with form as (select id from public.form_versions where code = 'rma-2026-v1'), profile as (select id from public.profiles where lower(email) = lower('araujo.alessandro@outlook.com.br') limit 1)
insert into public.publications (competency_id, version_number, status, published_by, published_at, publication_reason)
select c.id, 1, 'current', profile.id, coalesce(c.published_at, now()), 'Carga inicial dos indicadores RMA por serviço.'
from public.competencies c cross join form cross join profile
where c.form_version_id = form.id
on conflict (competency_id, version_number) do update set status = 'current', published_by = excluded.published_by, published_at = excluded.published_at, publication_reason = excluded.publication_reason;

-- Os snapshots acima são a fonte oficial do dashboard; não alteramos
-- indicator_values de competências que já estejam publicadas.

with source_data (indicator_code, unit_code, source_name, month_values) as (values
  ('rma_2026_quantidade_atendimentos_centro_pop', 'centro-pop-resende', 'CENTRO POP', array[165,128,128,128,156,224,169,178,148,141,114,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_creas', 'creas-resende', 'CENTRO', array[125,116,96,90,93,129,124,145,99,92,133,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_creas', 'creas-parque-amorim', 'PARQUE AMORIM', array[138,60,80,94,91,110,65,92,185,82,172,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_creas', 'creas-santa-amelia', 'SANTA AMELIA', array[48,71,54,50,34,34,48,71,79,188,89,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-01-xavantes', 'XAVANTE', array[457,474,689,1442,1229,1553,437,325,1709,942,2404,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-02-santa-marta', 'SANTA MARTA', array[1648,1037,1503,1267,2086,1222,2046,1268,1302,1087,1641,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-03-nova-aurora', 'NOVA AURORA', array[1259,1296,2275,1844,2164,1645,1669,1121,1165,1237,1454,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-04-lote-xv', 'LOTE XV', array[2526,2148,3600,3600,2320,83,70,70,2350,2071,1990,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-05-shangrila', 'SHANGRILA', array[551,576,1308,979,912,757,836,760,941,813,667,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-06-bom-pastor', 'BOM PASTOR', array[4312,4694,3917,2622,3761,4190,5017,4772,4772,4860,4880,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-07-sargento-roncalli', 'RONCALLI', array[524,557,654,898,1006,984,1033,862,838,803,973,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-08-parque-suecia', 'SUECIA', array[457,27,973,889,1016,977,1005,891,765,696,590,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-09-jardim-do-ipe', 'JARDIM DO IPÊ', array[1055,1102,1920,1002,1769,1478,1590,1217,1213,1500,1027,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-10-centro', 'CENTRO', array[2694,1999,2111,1720,2582,1958,217,2174,3203,2677,2270,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-11-wona', 'WONA', array[388,75,1516,1254,1486,1510,1131,1000,1106,1105,877,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-12-babi', 'BABI', array[826,1788,4624,4175,2203,1520,2347,2607,2375,3290,1720,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-13-santa-tereza', 'SANTA TEREZA', array[426,356,567,394,302,353,327,300,593,213,189,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-14-jardim-redentor', 'REDENTOR', array[302,90,257,3351,1276,1564,2630,1399,2653,1233,2542,0]::numeric[]),
  ('rma_2026_quantidade_atendimentos_cras', 'cras-15-parque-sao-jose', 'SÃO JOSÉ', array[0,164,89,170,155,186,113,171,332,245,223,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-01-xavantes', 'XAVANTE', array[111,112,113,113,104,104,104,104,104,104,105,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-02-santa-marta', 'SANTA MARTA', array[63,64,67,70,83,86,93,92,93,109,122,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-03-nova-aurora', 'NOVA AURORA', array[58,67,74,74,76,78,79,84,85,88,91,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-04-lote-xv', 'LOTE XV', array[64,64,64,64,64,66,69,66,67,68,68,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-05-shangrila', 'SHANGRILA', array[165,169,162,176,178,177,178,183,184,185,189,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-06-bom-pastor', 'BOM PASTOR', array[80,88,91,94,104,106,114,122,128,131,131,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-07-sargento-roncalli', 'RONCALLI', array[41,49,55,72,81,85,87,93,94,77,96,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-08-parque-suecia', 'SUECIA', array[124,114,114,117,117,86,55,63,64,66,66,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-09-jardim-do-ipe', 'JARDIM DO IPÊ', array[109,111,116,111,144,144,146,145,145,148,118,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-10-centro', 'CENTRO', array[292,293,294,78,82,85,72,76,79,81,87,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-11-wona', 'WONA', array[21,22,22,30,35,39,41,45,50,50,56,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-12-babi', 'BABI', array[65,65,68,73,74,75,76,80,85,95,96,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-13-santa-tereza', 'SANTA TEREZA', array[102,4,70,36,38,19,10,21,34,34,36,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-14-jardim-redentor', 'REDENTOR', array[23,30,37,44,52,85,87,86,85,88,91,0]::numeric[]),
  ('rma_2026_familias_paif', 'cras-15-parque-sao-jose', 'SÃO JOSÉ', array[0,38,38,38,39,39,39,40,37,37,37,0]::numeric[]),
  ('rma_2026_familias_paefi', 'creas-resende', 'CENTRO', array[187,191,175,188,190,207,201,203,206,208,210,0]::numeric[]),
  ('rma_2026_familias_paefi', 'creas-parque-amorim', 'PARQUE AMORIM', array[80,78,85,90,90,93,48,47,52,56,56,0]::numeric[]),
  ('rma_2026_familias_paefi', 'creas-santa-amelia', 'SANTA AMELIA', array[111,122,122,122,122,122,122,122,119,119,123,0]::numeric[])
), months as (
  select s.*, m.month_number, m.monthly_value
  from source_data s cross join lateral unnest(s.month_values) with ordinality m(monthly_value, month_number)
), form as (select id from public.form_versions where code = 'rma-2026-v1'),
indicator as (select id, code from public.indicators where form_version_id = (select id from form))
insert into public.publication_snapshots (
  publication_id, competency_id, indicator_id, snapshot_kind,
  numeric_value, value_status, source_record_id
)
select p.id, c.id, i.id, 'indicator_value', months.monthly_value, 'informed', null
from months
join public.units u on u.code = months.unit_code
join public.competencies c on c.unit_id = u.id
  and c.form_version_id = (select id from form)
  and c.reference_year = 2026
  and c.reference_month = months.month_number::integer
join public.publications p on p.competency_id = c.id
  and p.version_number = c.current_publication_version
  and p.status = 'current'
join indicator i on i.code = months.indicator_code
on conflict (publication_id, indicator_id) where snapshot_kind = 'indicator_value' do update
set numeric_value = excluded.numeric_value, value_status = excluded.value_status;

