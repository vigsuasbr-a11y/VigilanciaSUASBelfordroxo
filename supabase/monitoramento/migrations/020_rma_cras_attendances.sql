-- Adiciona ao RMA os atendimentos mensais próprios dos CRAS.
-- PAIF permanece como indicador separado de famílias em acompanhamento.

with form as (select id from public.form_versions where code = 'rma-2026-v1'),
groups as (select id from public.indicator_groups where form_version_id = (select id from form) and code = 'rma-atendimentos')
insert into public.indicators (
  form_version_id, group_id, code, original_name, display_name, description,
  source_metadata, data_type, unit_of_measure, calculation_type,
  annual_aggregation_type, required, accepts_zero, allows_empty,
  allows_not_applicable, minimum_value, display_order, active,
  is_dashboard_featured, dashboard_default_presentation,
  dashboard_card_enabled, dashboard_chart_enabled
)
select form.id, groups.id,
  'rma_2026_quantidade_atendimentos_cras',
  'Atendimentos — CRAS',
  'Atendimentos — CRAS',
  'Quantidade mensal de atendimentos realizados pelas unidades CRAS.',
  jsonb_build_object(
    'source_type', 'xlsx', 'source_year', 2026,
    'service_type', 'cras', 'metric_type', 'flow',
    'source_files', jsonb_build_array('QUANTIDADE DE ATENDIMENTOS CRAS - 2026.xlsx'),
    'entry_policy', 'monthly_manual_or_apps_script', 'closing_month', 12
  ),
  'integer', 'atendimentos', 'monthly_flow'::public.indicator_calculation_type,
  'sum'::public.annual_aggregation_type, true, true, false, false, 0, 1, true,
  true, 'cartao_e_serie_historica', true, true
from form cross join groups
on conflict (form_version_id, code) do update
set display_name = excluded.display_name,
    description = excluded.description,
    source_metadata = excluded.source_metadata,
    unit_of_measure = excluded.unit_of_measure,
    calculation_type = excluded.calculation_type,
    annual_aggregation_type = excluded.annual_aggregation_type,
    is_dashboard_featured = true,
    active = true,
    updated_at = now();

-- Dados da aba 2026 da planilha. Dezembro permanece zerado enquanto o mês não fecha.
with source_data (unit_code, source_name, month_values) as (values
  ('cras-01-xavantes', 'XAVANTE', array[457,474,689,1442,1229,1553,437,325,1709,942,0,0]::numeric[]),
  ('cras-02-santa-marta', 'SANTA MARTA', array[1648,1037,1503,1267,2086,1222,2046,1268,1302,1087,0,0]::numeric[]),
  ('cras-03-nova-aurora', 'NOVA AURORA', array[1259,1296,2275,1844,2164,1645,1669,1121,1165,1237,0,0]::numeric[]),
  ('cras-04-lote-xv', 'LOTE XV', array[2526,2148,3600,3600,2320,83,70,70,2350,2071,0,0]::numeric[]),
  ('cras-05-shangrila', 'SHANGRILA', array[551,576,1308,979,912,757,836,760,941,813,0,0]::numeric[]),
  ('cras-06-bom-pastor', 'BOM PASTOR', array[4312,4694,3917,2622,3761,4190,5017,4772,4772,4860,0,0]::numeric[]),
  ('cras-07-sargento-roncalli', 'RONCALLI', array[524,557,654,898,1006,984,1033,862,838,803,0,0]::numeric[]),
  ('cras-08-parque-suecia', 'SUECIA', array[457,27,973,889,1016,977,1005,891,765,696,0,0]::numeric[]),
  ('cras-09-jardim-do-ipe', 'JARDIM DO IPÊ', array[1055,1102,1920,1002,1769,1478,1590,1217,1213,1500,0,0]::numeric[]),
  ('cras-10-centro', 'CENTRO', array[2694,1999,2111,1720,2582,1958,217,2174,3203,2677,0,0]::numeric[]),
  ('cras-11-wona', 'WONA', array[388,75,1516,1254,1486,1510,1131,1000,1106,1105,0,0]::numeric[]),
  ('cras-12-babi', 'BABI', array[826,1788,4624,4175,2203,1520,2347,2607,2375,3290,0,0]::numeric[]),
  ('cras-13-santa-tereza', 'SANTA TEREZA', array[426,356,567,394,302,353,327,300,593,213,0,0]::numeric[]),
  ('cras-14-jardim-redentor', 'REDENTOR', array[302,90,257,3351,1276,1564,2630,1399,2653,1233,0,0]::numeric[]),
  ('cras-15-parque-sao-jose', 'SÃO JOSÉ', array[0,164,89,170,155,186,113,171,332,245,0,0]::numeric[])
), months as (
  select s.*, m.month_number, m.monthly_value
  from source_data s cross join lateral unnest(s.month_values) with ordinality m(monthly_value, month_number)
), form as (select id from public.form_versions where code = 'rma-2026-v1'),
indicator as (select id from public.indicators where form_version_id = (select id from form) and code = 'rma_2026_quantidade_atendimentos_cras')
insert into public.publication_snapshots (
  publication_id, competency_id, indicator_id, snapshot_kind,
  numeric_value, value_status, source_record_id
)
select p.id, c.id, indicator.id, 'indicator_value', months.monthly_value, 'informed', null
from months
join public.units u on u.code = months.unit_code
join public.competencies c on c.unit_id = u.id
  and c.form_version_id = (select id from form)
  and c.reference_year = 2026
  and c.reference_month = months.month_number::integer
join public.publications p on p.competency_id = c.id
  and p.version_number = c.current_publication_version
  and p.status = 'current'
cross join indicator
on conflict (publication_id, indicator_id) where snapshot_kind = 'indicator_value' do update
set numeric_value = excluded.numeric_value, value_status = excluded.value_status;
