-- Dados RMA 2026: atendimentos mensais de CRAS e CREAS.
-- A fonte usa nomes operacionais; os unit_code abaixo preservam o cadastro oficial.

alter table public.form_versions drop constraint if exists form_versions_service_type_valid;
alter table public.form_versions
  add constraint form_versions_service_type_valid
  check (service_type in ('cras', 'creas', 'centro_pop', 'rma'));

update public.units
set name = 'Centro',
    full_name = 'CREAS - Centro',
    acronym = 'CREAS-CENTRO',
    unit_type = 'creas',
    display_order = 101,
    active = true,
    updated_at = now()
where code = 'creas-resende';

insert into public.units (code, roman_number, name, full_name, acronym, unit_type, display_order, active)
values
  ('creas-parque-amorim', null, 'Parque Amorim', 'CREAS - Parque Amorim', 'CREAS-PARQUE-AMORIM', 'creas', 102, true),
  ('creas-santa-amelia', null, 'Santa Amélia', 'CREAS - Santa Amélia', 'CREAS-SANTA-AMELIA', 'creas', 103, true)
on conflict (code) do update
set name = excluded.name,
    full_name = excluded.full_name,
    acronym = excluded.acronym,
    unit_type = excluded.unit_type,
    display_order = excluded.display_order,
    active = true,
    updated_at = now();

insert into public.form_versions (
  code, name, year, version, status, service_type, source_metadata, active, valid_from, published_at
)
values (
  'rma-2026-v1',
  'Dados RMA',
  2026,
  1,
  'active',
  'rma',
  jsonb_build_object(
    'source_files', jsonb_build_array(
      'QUANTIDADE DE ATENDIMENTOS CRAS - 2026VATT.xlsx',
      'QUANTIDADE DE ATENDIMENTOS CREAS - 2026ATT.xlsx'
    ),
    'source_year', 2026,
    'name_mapping', jsonb_build_object(
      'XAVANTE', 'cras-01-xavantes',
      'RONCALLI', 'cras-07-sargento-roncalli',
      'SUECIA', 'cras-08-parque-suecia',
      'REDENTOR', 'cras-14-jardim-redentor',
      'SÃO JOSÉ', 'cras-15-parque-sao-jose',
      'CENTRO', 'creas-resende'
    )
  ),
  true,
  '2026-01-01',
  now()
)
on conflict (code) do update
set name = excluded.name,
    year = excluded.year,
    version = excluded.version,
    status = excluded.status,
    service_type = excluded.service_type,
    source_metadata = excluded.source_metadata,
    active = true,
    valid_from = excluded.valid_from,
    published_at = coalesce(public.form_versions.published_at, excluded.published_at);

with form as (
  select id from public.form_versions where code = 'rma-2026-v1'
)
insert into public.indicator_groups (
  form_version_id, code, name, source_name, inferred_name, display_order, active
)
select id, 'rma-atendimentos', 'Quantidade de atendimentos', 'Planilhas de atendimentos RMA', false, 1, true
from form
on conflict (form_version_id, code) do update
set name = excluded.name,
    source_name = excluded.source_name,
    display_order = excluded.display_order,
    active = true,
    updated_at = now();

with form as (
  select id from public.form_versions where code = 'rma-2026-v1'
), grp as (
  select id from public.indicator_groups
  where form_version_id = (select id from form) and code = 'rma-atendimentos'
)
insert into public.indicators (
  form_version_id, group_id, code, original_name, display_name, description,
  source_metadata, data_type, unit_of_measure, calculation_type,
  annual_aggregation_type, required, accepts_zero, allows_empty,
  allows_not_applicable, minimum_value, display_order, active,
  is_dashboard_featured, dashboard_default_presentation,
  dashboard_card_enabled, dashboard_chart_enabled
)
select
  form.id,
  grp.id,
  'rma_2026_quantidade_atendimentos',
  'Quantidade de atendimentos',
  'Quantidade de atendimentos',
  'Quantidade mensal de atendimentos informada pela unidade no RMA.',
  jsonb_build_object('source_type', 'xlsx', 'source_year', 2026, 'months', '1-12'),
  'integer',
  'quantidade',
  'monthly_flow',
  'sum',
  true,
  true,
  false,
  false,
  0,
  1,
  true,
  true,
  'cartao_e_serie_historica',
  true,
  true
from form cross join grp
on conflict (form_version_id, code) do update
set display_name = excluded.display_name,
    description = excluded.description,
    source_metadata = excluded.source_metadata,
    active = true,
    updated_at = now();

with source_data (unit_code, source_name, month_values) as (
  values
    ('cras-01-xavantes', 'XAVANTE', array[457,474,689,1442,1229,1553,437,325,1709,942,2404,0]::numeric[]),
    ('cras-02-santa-marta', 'SANTA MARTA', array[1648,1037,1503,1267,2086,1222,2046,1268,1302,1087,1641,0]::numeric[]),
    ('cras-03-nova-aurora', 'NOVA AURORA', array[1259,1296,2275,1844,2164,1645,1669,1121,1165,1237,1454,0]::numeric[]),
    ('cras-04-lote-xv', 'LOTE XV', array[2526,2148,3600,3600,2320,83,70,70,2350,2071,83,0]::numeric[]),
    ('cras-05-shangrila', 'SHANGRILA', array[551,576,1308,979,912,757,836,760,941,813,667,0]::numeric[]),
    ('cras-06-bom-pastor', 'BOM PASTOR', array[4312,4694,3917,2622,3761,4190,5017,4772,4772,4860,4880,0]::numeric[]),
    ('cras-07-sargento-roncalli', 'RONCALLI', array[524,557,654,898,1006,984,1033,862,838,803,973,0]::numeric[]),
    ('cras-08-parque-suecia', 'SUECIA', array[457,27,973,889,1016,977,1005,891,765,696,590,0]::numeric[]),
    ('cras-09-jardim-do-ipe', 'JARDIM DO IPÊ', array[1055,1102,1920,1002,1769,1478,1590,1217,1213,1500,1027,0]::numeric[]),
    ('cras-10-centro', 'CENTRO', array[2694,1999,2111,1720,2582,1958,217,2174,3203,2677,2270,0]::numeric[]),
    ('cras-11-wona', 'WONA', array[388,75,1516,1254,1486,1510,1131,1000,1106,1105,877,0]::numeric[]),
    ('cras-12-babi', 'BABI', array[826,1788,4624,4175,2203,1520,2347,2607,2375,3290,1720,0]::numeric[]),
    ('cras-13-santa-tereza', 'SANTA TEREZA', array[426,356,567,394,302,353,327,300,593,213,0,0]::numeric[]),
    ('cras-14-jardim-redentor', 'REDENTOR', array[302,90,257,3351,1276,1564,2630,1399,2653,1233,2542,0]::numeric[]),
    ('cras-15-parque-sao-jose', 'SÃO JOSÉ', array[0,164,89,170,155,186,113,171,332,245,223,0]::numeric[]),
    ('creas-resende', 'CENTRO', array[125,116,96,90,93,129,124,145,99,92,133,0]::numeric[]),
    ('creas-parque-amorim', 'PARQUE AMORIM', array[138,60,80,94,91,110,65,92,185,82,172,0]::numeric[]),
    ('creas-santa-amelia', 'SANTA AMELIA', array[48,71,54,50,34,34,48,71,79,188,89,0]::numeric[])
), form as (
  select id from public.form_versions where code = 'rma-2026-v1'
), profile as (
  select id from public.profiles where lower(email) = lower('araujo.alessandro@outlook.com.br') limit 1
), months as (
  select source_data.unit_code, source_data.source_name, month_number, monthly_value
  from source_data
  cross join lateral unnest(source_data.month_values) with ordinality as m(monthly_value, month_number)
)
insert into public.competencies (
  unit_id, form_version_id, reference_year, reference_month, status,
  completion_percentage, created_by, updated_by, submitted_by,
  submitted_at, reviewed_by, reviewed_at, published_by, published_at,
  current_publication_version, general_notes
)
select
  u.id,
  form.id,
  2026,
  months.month_number::integer,
  'reviewed',
  100,
  profile.id,
  profile.id,
  profile.id,
  now(),
  profile.id,
  now(),
  profile.id,
  now(),
  1,
  format('Importado do RMA 2026; nome na fonte: %s.', months.source_name)
from months
join public.units u on u.code = months.unit_code
cross join form
cross join profile
on conflict (unit_id, form_version_id, reference_year, reference_month) do update
set status = excluded.status,
    completion_percentage = excluded.completion_percentage,
    updated_by = excluded.updated_by,
    submitted_by = excluded.submitted_by,
    submitted_at = excluded.submitted_at,
    reviewed_by = excluded.reviewed_by,
    reviewed_at = excluded.reviewed_at,
    published_by = excluded.published_by,
    published_at = excluded.published_at,
    current_publication_version = excluded.current_publication_version,
    general_notes = excluded.general_notes,
    updated_at = now();

with source_data (unit_code, month_values) as (
  values
    ('cras-01-xavantes', array[457,474,689,1442,1229,1553,437,325,1709,942,2404,0]::numeric[]),
    ('cras-02-santa-marta', array[1648,1037,1503,1267,2086,1222,2046,1268,1302,1087,1641,0]::numeric[]),
    ('cras-03-nova-aurora', array[1259,1296,2275,1844,2164,1645,1669,1121,1165,1237,1454,0]::numeric[]),
    ('cras-04-lote-xv', array[2526,2148,3600,3600,2320,83,70,70,2350,2071,83,0]::numeric[]),
    ('cras-05-shangrila', array[551,576,1308,979,912,757,836,760,941,813,667,0]::numeric[]),
    ('cras-06-bom-pastor', array[4312,4694,3917,2622,3761,4190,5017,4772,4772,4860,4880,0]::numeric[]),
    ('cras-07-sargento-roncalli', array[524,557,654,898,1006,984,1033,862,838,803,973,0]::numeric[]),
    ('cras-08-parque-suecia', array[457,27,973,889,1016,977,1005,891,765,696,590,0]::numeric[]),
    ('cras-09-jardim-do-ipe', array[1055,1102,1920,1002,1769,1478,1590,1217,1213,1500,1027,0]::numeric[]),
    ('cras-10-centro', array[2694,1999,2111,1720,2582,1958,217,2174,3203,2677,2270,0]::numeric[]),
    ('cras-11-wona', array[388,75,1516,1254,1486,1510,1131,1000,1106,1105,877,0]::numeric[]),
    ('cras-12-babi', array[826,1788,4624,4175,2203,1520,2347,2607,2375,3290,1720,0]::numeric[]),
    ('cras-13-santa-tereza', array[426,356,567,394,302,353,327,300,593,213,0,0]::numeric[]),
    ('cras-14-jardim-redentor', array[302,90,257,3351,1276,1564,2630,1399,2653,1233,2542,0]::numeric[]),
    ('cras-15-parque-sao-jose', array[0,164,89,170,155,186,113,171,332,245,223,0]::numeric[]),
    ('creas-resende', array[125,116,96,90,93,129,124,145,99,92,133,0]::numeric[]),
    ('creas-parque-amorim', array[138,60,80,94,91,110,65,92,185,82,172,0]::numeric[]),
    ('creas-santa-amelia', array[48,71,54,50,34,34,48,71,79,188,89,0]::numeric[])
), months as (
  select source_data.unit_code, month_number, monthly_value
  from source_data
  cross join lateral unnest(source_data.month_values) with ordinality as m(monthly_value, month_number)
), form as (
  select id from public.form_versions where code = 'rma-2026-v1'
), indicator as (
  select id from public.indicators where form_version_id = (select id from form) and code = 'rma_2026_quantidade_atendimentos'
), profile as (
  select id from public.profiles where lower(email) = lower('araujo.alessandro@outlook.com.br') limit 1
)
insert into public.indicator_values (
  competency_id, indicator_id, numeric_value, value_status,
  informed_by, informed_at, updated_by, updated_at
)
select c.id, indicator.id, months.monthly_value, 'informed', profile.id, now(), profile.id, now()
from months
join public.units u on u.code = months.unit_code
join public.competencies c on c.unit_id = u.id
  and c.form_version_id = (select id from form)
  and c.reference_year = 2026
  and c.reference_month = months.month_number::integer
cross join indicator
cross join profile
on conflict (competency_id, indicator_id) do update
set numeric_value = excluded.numeric_value,
    value_status = excluded.value_status,
    informed_by = excluded.informed_by,
    informed_at = excluded.informed_at,
    updated_by = excluded.updated_by,
    updated_at = now();

with form as (
  select id from public.form_versions where code = 'rma-2026-v1'
), profile as (
  select id from public.profiles where lower(email) = lower('araujo.alessandro@outlook.com.br') limit 1
)
insert into public.publications (
  competency_id, version_number, status, published_by, published_at, publication_reason
)
select c.id, 1, 'current', profile.id, coalesce(c.published_at, now()), 'Importação inicial dos dados RMA 2026.'
from public.competencies c
cross join form
cross join profile
where c.form_version_id = form.id
on conflict (competency_id, version_number) do update
set status = excluded.status,
    published_by = excluded.published_by,
    published_at = excluded.published_at,
    publication_reason = excluded.publication_reason;

with form as (
  select id from public.form_versions where code = 'rma-2026-v1'
), indicator as (
  select id from public.indicators where form_version_id = (select id from form) and code = 'rma_2026_quantidade_atendimentos'
)
insert into public.publication_snapshots (
  publication_id, competency_id, indicator_id, snapshot_kind,
  numeric_value, value_status, source_record_id
)
select p.id, p.competency_id, indicator.id, 'indicator_value', iv.numeric_value, iv.value_status, iv.id
from public.publications p
join public.indicator_values iv on iv.competency_id = p.competency_id
cross join indicator
where p.version_number = 1
  and iv.indicator_id = indicator.id
  and p.competency_id in (select id from public.competencies where form_version_id = (select id from form))
  and not exists (
    select 1 from public.publication_snapshots ps
    where ps.publication_id = p.id and ps.indicator_id = indicator.id and ps.snapshot_kind = 'indicator_value'
  );

update public.competencies
set status = 'published',
    updated_at = now()
where form_version_id = (select id from public.form_versions where code = 'rma-2026-v1')
  and status = 'reviewed';
