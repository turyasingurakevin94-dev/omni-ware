-- 0206: the old yard hook goes off (the whole-project review, step 1, 29 Dec 2026).
--
-- WHY. Before the Store app, a Database Webhook on saved_quotes ("omni-my-webhook") called the
-- notify-worker edge function on every change to an order, and that sent "New order to prepare" and
-- "Next to pick" to the old Worker app. Since 0183 the Store app has its own push for the same moment
-- (order.pick, through push_outbox and push-send), and 0183's header says: "turn those two webhooks off
-- when the new app replaces store.html". The new Store app replaced it; the hook was still on, so one
-- order rang twice, and every order change made one more call out of the database.
--
-- WHAT. The trigger is switched off, not dropped, so it can be switched back on with one line.
-- The hook was made in the Supabase dashboard, never by a migration, so a database built from these
-- files has no such trigger: then this does nothing.
--
-- Touches no table row, no money, no stock, no right, no role_tasks. push-send's hook on push_outbox
-- is not touched. The notify-worker function itself stays deployed until the Worker page is retired.
--
-- Safe to run twice.
--
-- CHECK AFTERWARDS:
--   select tgname, tgenabled from pg_trigger where tgname = 'omni-my-webhook';   -- tgenabled = 'D'
--
-- ROLLBACK:
--   alter table public.saved_quotes enable trigger "omni-my-webhook";

do $$
begin
  if exists (select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relname = 'saved_quotes' and t.tgname = 'omni-my-webhook' and not t.tgisinternal) then
    alter table public.saved_quotes disable trigger "omni-my-webhook";
  end if;
end $$;
