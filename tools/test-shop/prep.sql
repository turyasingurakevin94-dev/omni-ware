-- The test shop's two pieces of glue, run by tools/test-shop/setup.sh.
--
-- 1. Before the migrations: auth.uid(), auth.role() and auth.jwt() read the
--    claims the way PostgREST 12 sets them (one json setting,
--    request.jwt.claims), not the old per-claim settings the test shim reads
--    (test/fixtures/supabase-shim.sql). seed.sql acts as each person the
--    same way: set request.jwt.claims = '{"sub":"<their id>"}'.
--
-- 2. After the migrations (\if :after): PostgREST's login, and the grants
--    Supabase gives its three roles. Row-level security still decides
--    every row; these only open the doors it guards.
\if :after
do $$ begin create role authenticator login password 'shop' noinherit;
exception when duplicate_object then alter role authenticator login password 'shop'; end $$;
grant anon, authenticated, service_role to authenticator;
grant usage on schema public, auth, extensions to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all functions in schema public to anon, authenticated, service_role;
grant select on auth.users to service_role;
\else
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
                         current_setting('request.jwt.claim.sub', true)), '')::uuid $$;
create or replace function auth.role() returns text language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
                  nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
\endif
