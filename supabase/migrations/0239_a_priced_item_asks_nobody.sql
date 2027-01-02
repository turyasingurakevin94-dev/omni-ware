-- 0239 · A new item the shop's markup already prices asks nobody (the line-up A3-4, 2 Jan 2027).
--
-- sourcing_leads_ow_push told the Manager "New item to price" for every item Sourcing listed, though the shop's own
-- markup had priced it the same second (0198) and nothing waited on him: his Today was rightly empty. He is told now
-- only when no markup covers it (ow_markup_rule, the one rule), or when Sourcing sends an idea for him to weigh.
-- Less is pushed, nothing else. No rights, no role_tasks, no table. Safe to run twice.
-- Undo: run the patch the other way.
-- ---------------------------------------------------------------------
do $mig$
declare
  src text := replace(pg_get_functiondef('public.sourcing_leads_ow_push()'::regprocedure), chr(13), '');
  a text := 'if found and coalesce(p.wholesale_markup_value, 0) = 0 and coalesce(p.retail_markup_value, 0) = 0 then';
begin
  if position('ow_markup_rule(p' in src) > 0 then return; end if;
  if position(a in src) = 0 then raise exception '0239: sourcing_leads_ow_push is not the shape expected; not changed.'; end if;
  execute replace(src, a, 'if found and coalesce(p.wholesale_markup_value, 0) = 0 and coalesce(p.retail_markup_value, 0) = 0
         and (ow_markup_rule(p, null, ''wholesale'', false, (select s.presets::jsonb from app_settings s where s.shop_id = new.shop_id limit 1)) is null
              or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(new.candidates) = ''array'' then new.candidates else ''[]''::jsonb end) c
                          where c ->> ''kind'' = ''meta'' and coalesce(ow_num(c -> ''markupSuggestion'' ->> ''pct''), 0) > 0)) then');
end $mig$;
