-- 0204 · The Owner app, round 1 of the live test (docs/audit/owner/ROUND-1.md: OWN-001, OWN-002, OWN-004). After 0203.
-- Nothing here changes a record: four functions, one trigger.

-- =====================================================================
-- 1. A NAME, NEVER A LOGIN HANDLE (OWN-002)
-- =====================================================================
-- "grace2", "musa.k1", "d@shop.ug": the rule of src/core/names.ts looksHandle.
create or replace function ow_is_handle(p text) returns boolean
language sql immutable as $$ select coalesce(btrim(p) ~ '@' or (btrim(p) ~ '\d' and btrim(p) !~ '\s'), false) $$;

-- Somebody's first name: the staff record's, else the one they chose. A handle is neither: null, and the caller says the role.
create or replace function ow_who(p_shop uuid, p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select ow_first_word(s.name) from staff s where s.shop_id = p_shop and s.user_id = p_user and not ow_is_handle(s.name) limit 1),
    (select ow_first_word(m.display_name) from shop_members m where m.shop_id = p_shop and m.user_id = p_user and not ow_is_handle(m.display_name) limit 1)) $$;

-- The log's line keeps who did it by name: a handle written there by any function or phone becomes their role.
create or replace function decision_log_ow_real_name() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if ow_is_handle(new.by_name) then
    new.by_name := coalesce(ow_who(new.shop_id, new."by"), case new.role when 'staff' then 'The yard' else 'The ' || new.role end, 'A colleague');
  end if;
  return new;
end $$;
-- After decision_log_ow_owner_fill (triggers run by name), which may fill the name from the login.
drop trigger if exists decision_log_ow_real_name on decision_log;
create trigger decision_log_ow_real_name before insert on decision_log for each row execute function decision_log_ow_real_name();

-- =====================================================================
-- 2. PUT BACK ONLY WHAT STILL STANDS (OWN-004)
-- =====================================================================
-- As 0203, but a figure the owner changed since is changed since too: the older line is not put back over it.
create or replace function ow_act_step(l decision_log, k int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  key text := l.ref ->> 'key';
  cur jsonb; want jsonb; back jsonb; word text; still boolean;
  who text; whom uuid; aft jsonb;
  c customers%rowtype; n manager_notes%rowtype; st text;
begin
  if k = 2 then
    select jsonb_build_object('wholesaleMarkupType', p.wholesale_markup_type, 'wholesaleMarkupValue', p.wholesale_markup_value, 'retailMarkupType', p.retail_markup_type, 'retailMarkupValue', p.retail_markup_value,
             'stockWholesaleMarkupType', p.stock_wholesale_markup_type, 'stockWholesaleMarkupValue', p.stock_wholesale_markup_value, 'stockRetailMarkupType', p.stock_retail_markup_type, 'stockRetailMarkupValue', p.stock_retail_markup_value)
      into cur from products p where p.shop_id = l.shop_id and p.id = l.ref ->> 'id';
    if not found then return '{"can": false, "why": "It is off the list", "gone": true}'; end if;
    select jsonb_object_agg(e.key, cur -> e.key) into cur from jsonb_each(coalesce(l.after, '{}'::jsonb)) e;
    want := l.after; word := ow_markup_word(cur, l.before);
    back := case when jsonb_typeof(l.before) = 'object' and l.before <> '{}'::jsonb then l.before end;
  elsif k in (3, 5, 32) then
    select s.presets -> key into cur from app_settings s where s.shop_id = l.shop_id;
    want := l.after -> key; word := ow_preset_word(key, cur, l.before -> key);
    back := case when jsonb_typeof(l.before -> key) = 'object' then l.before -> key end;
    if k = 32 then cur := cur -> 'perDay'; want := want -> 'perDay'; back := back -> 'perDay'; end if;
  elsif k = 4 and l.ref ->> 'table' = 'customers' then
    select * into c from customers x where x.shop_id = l.shop_id and x.id = l.ref ->> 'id';
    if not found then return '{"can": false, "why": "They are off the list", "gone": true}'; end if;
    cur := jsonb_build_object('limit', c.credit_limit, 'terms', c.terms_days);
    want := jsonb_build_object('limit', l.after -> 'credit_limit', 'terms', l.after -> 'terms_days');
    back := jsonb_build_object('limit', l.before -> 'credit_limit', 'terms', l.before -> 'terms_days');
    word := ow_limit_word(c.credit_limit, c.terms_days, true);
  elsif k = 18 then
    select r.status into st from restock_buys r where r.shop_id = l.shop_id and r.id = ow_uuid(l.ref ->> 'id');
    if st is null or st not in ('planned', 'held') or l.after ->> 'status' = 'cancelled' then
      return jsonb_build_object('can', false, 'gone', true, 'why', case when st in ('on_trip', 'collected') then 'Bought already' else 'Called off' end); end if;
    cur := to_jsonb(st); want := l.after -> 'status'; back := l.before -> 'status'; word := case st when 'held' then 'Not yet' else 'Go ahead' end;
  elsif k = 19 then
    select * into n from manager_notes x where x.shop_id = l.shop_id and x.kind = 'target' and x.status = 'open' and x.body ->> 'metric' = 'sales' and x.body ->> 'who' = l.after -> 'goal' ->> 'who'
       and x.body ->> 'from' <= l.after -> 'goal' ->> 'to' and x.body ->> 'to' >= l.after -> 'goal' ->> 'from' order by x.id desc limit 1;
    if (l.after -> 'goal' ->> 'to') < ow_today()::text then return '{"can": false, "why": "That month is over", "gone": true}'; end if;
    cur := n.body -> 'aim'; want := l.after -> 'goal' -> 'aim'; back := l.before -> 'goals' -> -1 -> 'aim'; word := coalesce(ow_money(ow_num(n.body ->> 'aim')), 'none');
  else return null; end if;

  still := cur is not distinct from want;
  if not still then
    -- Whose figure stands there now: the last line of the same decision (not of anything else about the same customer),
    -- and only if that line's figure is the one that stands. The owner's own counts as anybody's (OWN-004).
    if k = 19 then whom := ow_uuid(n.body ->> 'setBy');
    else
      select x.by, x.after into whom, aft from decision_log x where x.shop_id = l.shop_id and x.ref ->> 'table' = l.ref ->> 'table' and x.ref ->> 'id' = l.ref ->> 'id' and x.at >= l.at and x.id <> l.id
         and (case when key is null then x.task = l.task else x.ref ->> 'key' = key end)
         and (k <> 2 or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(x.after) = 'object' then x.after else '{}' end) e where l.after ? e))
       order by x.at desc, x.id desc limit 1;
      if cur is distinct from (case k when 2 then (select jsonb_object_agg(e.key, coalesce(aft -> e.key, e.value)) from jsonb_each(l.after) e) when 3 then aft -> key when 5 then aft -> key when 32 then aft -> key -> 'perDay'
           when 4 then jsonb_build_object('limit', aft -> 'credit_limit', 'terms', aft -> 'terms_days') else aft -> 'status' end) then whom := null; end if;
    end if;
    who := case when whom = auth.uid() then ow_owner_word(l.shop_id) else coalesce(ow_who(l.shop_id, whom), 'Somebody') end;
    return jsonb_build_object('can', false, 'since', true, 'now', word, 'by', who, 'back', back, 'why', 'Changed since: now ' || ow_lc(word));
  end if;
  return jsonb_build_object('can', back is not null, 'now', word, 'back', back, 'why', case when back is null then case k when 19 then 'It is their first goal' else 'Nothing from before' end end);
end $$;

-- =====================================================================
-- 3. SOMEBODY WITH A LOGIN AND NO STAFF RECORD (OWN-001)
-- =====================================================================
-- The first change to them makes the record, with the job their login has; then it is the same change as anybody's.
-- p_person.id is 'user:<login>', as the app names them. A refusal below takes the record back with it.
create or replace function owner_save_login(p_shop_id uuid, p_person jsonb, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid; pid text; m shop_members%rowtype;
begin
  if not is_shop_admin(p_shop_id) then raise exception 'Only the owner hires, or changes someone.' using errcode = '42501'; end if;
  u := ow_uuid(substring(p_person ->> 'id' from '^user:(.+)$'));
  select * into m from shop_members x where x.shop_id = p_shop_id and x.user_id = u for update;
  if not found then raise exception 'That person is no longer on the team.' using errcode = 'P0002'; end if;
  if m.role in ('owner', 'admin') then raise exception 'An owner is not changed here.' using errcode = '22023'; end if;
  select s.id into pid from staff s where s.shop_id = p_shop_id and s.user_id = u limit 1;
  if pid is null then
    pid := next_entity_id(p_shop_id, 'staff', 'ST', 3, coalesce((select max(substring(s.id from '^ST(\d+)$')::bigint) from staff s where s.shop_id = p_shop_id), 0));
    insert into staff (shop_id, id, user_id, name, phone, role, unavailable)
      values (p_shop_id, pid, u, case when ow_is_handle(m.display_name) or btrim(coalesce(m.display_name, '')) = '' then ow_role_word(case m.role when 'staff' then 'worker' else m.role end) else btrim(m.display_name) end,
              '', case m.role when 'staff' then 'worker' else m.role end, false);
  end if;
  return owner_save_person(p_shop_id, p_person || jsonb_build_object('id', pid), p_key);
end $$;

revoke all on function ow_is_handle(text), decision_log_ow_real_name() from public, anon, authenticated;
revoke all on function owner_save_login(uuid, jsonb, text) from public, anon;
grant execute on function owner_save_login(uuid, jsonb, text) to authenticated;
