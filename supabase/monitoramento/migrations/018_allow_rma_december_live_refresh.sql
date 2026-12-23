-- Permite a atualização em tempo real do indicador RMA de dezembro.
-- A proteção continua bloqueando qualquer outro indicador em competência publicada.

create or replace function public.block_published_competency_children()
returns trigger
language plpgsql
as $$
declare
  target_competency_id uuid;
  current_status public.competency_status;
  is_rma_december boolean := false;
begin
  target_competency_id := coalesce(new.competency_id, old.competency_id);

  select c.status
    into current_status
  from public.competencies c
  where c.id = target_competency_id;

  if current_status = 'published' then
    if tg_op <> 'DELETE' and tg_table_name = 'indicator_values' then
      select exists (
        select 1
        from public.competencies c
        join public.indicators i on i.id = new.indicator_id
        where c.id = target_competency_id
          and c.reference_month = 12
          and i.code = format('rma_%s_quantidade_atendimentos', c.reference_year)
      ) into is_rma_december;
    end if;

    if not is_rma_december then
      raise exception 'Competência publicada não pode ser editada diretamente'
        using errcode = '42501';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;
