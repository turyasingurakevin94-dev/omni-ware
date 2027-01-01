-- 0213: the shop's markup covers single pieces as it covers cartons.
--
-- Kevin, 1 Jan 2027: "yes it should also use it". The phone apps (Manager, Owner) show the shop ONE
-- markup and saved it as the carton (wholesale) markup only. So a single piece bought in from a
-- supplier had no markup anywhere: Sales said "Price coming" and an agent paid cost, while the same
-- piece from the shelf was priced with it (the line-up, B1 walk, #0698 and #0702).
--
--   1. set_shop_preset('defaultMarkup'): a percent markup sent with no piece (retail) markup of its
--      own is saved for pieces too. A shop whose console set a different piece markup keeps it.
--   2. Shops that already have a percent carton markup and no piece markup get the same for pieces.
--
-- Check after applying:
--   select position('0213' in pg_get_functiondef('set_shop_preset(uuid,text,jsonb)'::regprocedure)) > 0;
do $do$
declare
  src text := pg_get_functiondef('set_shop_preset(uuid,text,jsonb)'::regprocedure);
  was text := '  select presets into v_old from app_settings where shop_id = p_shop_id for update;';
  add text := '  -- 0213: the shop''s markup is one number on the phones: pieces as cartons.' || chr(10)
    || '  if p_key = ''defaultMarkup'' and coalesce(p_value ->> ''wholesaleType'', ''percent'') = ''percent''' || chr(10)
    || '     and coalesce((p_value ->> ''wholesaleValue'')::numeric, 0) > 0' || chr(10)
    || '     and coalesce((p_value ->> ''retailValue'')::numeric, 0) = 0 then' || chr(10)
    || '    p_value := p_value || jsonb_build_object(''retailType'', ''percent'', ''retailValue'', p_value -> ''wholesaleValue'');' || chr(10)
    || '  end if;' || chr(10);
begin
  if position('0213' in src) > 0 then return; end if;
  if position(was in src) = 0 then raise exception '0213: set_shop_preset is not the shape 0122 left; not changed.'; end if;
  execute replace(src, was, add || was);
end $do$;

update app_settings
   set presets = jsonb_set(presets, '{defaultMarkup}',
         (presets -> 'defaultMarkup') || jsonb_build_object('retailType', 'percent', 'retailValue', presets #> '{defaultMarkup,wholesaleValue}')),
       updated_at = now()
 where coalesce(presets #>> '{defaultMarkup,wholesaleType}', 'percent') = 'percent'
   and coalesce((presets #>> '{defaultMarkup,wholesaleValue}')::numeric, 0) > 0
   and coalesce((presets #>> '{defaultMarkup,retailValue}')::numeric, 0) = 0;
