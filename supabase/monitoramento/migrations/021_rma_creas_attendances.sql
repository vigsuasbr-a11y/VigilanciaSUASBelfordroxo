-- Adiciona ao RMA os atendimentos mensais próprios dos CREAS.
-- PAEFI permanece como indicador separado de famílias em acompanhamento.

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
  'rma_2026_quantidade_atendimentos_creas',
  'Atendimentos — CREAS',
  'Atendimentos — CREAS',
  'Quantidade mensal de atendimentos realizados pelas unidades CREAS.',
  jsonb_build_object(
    'source_type', 'xlsx', 'source_year', 2026,
    'service_type', 'creas', 'metric_type', 'flow',
    'source_files', jsonb_build_array('QUANTIDADE DE ATENDIMENTOS CREAS - 2026.xlsx'),
    'entry_policy', 'monthly_manual_or_apps_script', 'closing_month', 12
  ),
  'integer', 'atendimentos', 'monthly_flow'::public.indicator_calculation_type,
  'sum'::public.annual_aggregation_type, true, true, false, false, 0, 3, true,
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
  ('creas-resende', 'CENTRO', array[125,116,96,90,93,129,124,145,99,92,0,0]::numeric[]),
  ('creas-parque-amorim', 'PARQUE AMORIM', array[138,60,80,94,91,110,65,92,185,82,0,0]::numeric[]),
  ('creas-santa-amelia', 'SANTA AMELIA', array[48,71,54,50,34,34,48,71,79,188,0,0]::numeric[])
), months as (
  select s.*, m.month_number, m.monthly_value
  from source_data s cross join lateral unnest(s.month_values) with ordinality m(monthly_value, month_number)
), form as (select id from public.form_versions where code = 'rma-2026-v1'),
indicator as (select id from public.indicators where form_version_id = (select id from form) and code = 'rma_2026_quantidade_atendimentos_creas')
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
