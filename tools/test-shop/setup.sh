#!/usr/bin/env bash
# The test shop, made again from nothing (tools/test-shop/README.md).
#
#   Postgres 16 in /var/tmp/owshop on port 5498, database "shop":
#   the Supabase stand-in, the auth glue, every migration in order,
#   docs/audit/manager/0184b-credit-ask.sql, the grants, then seed.sql.
#   PostgREST 12.2.3 on :3000 and tools/test-shop/serve.cjs on :54321
#   are started if they are not running already.
#
# Safe to run again: the database is dropped and made afresh each time.
#   bash tools/test-shop/setup.sh            everything
#   NO_SEED=1 bash tools/test-shop/setup.sh  an empty shop
set -euo pipefail
export PGOPTIONS="-c client_min_messages=warning"

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HERE="$ROOT/tools/test-shop"
DIR="${SHOP_DIR:-/var/tmp/owshop}"
PORT="${SHOP_PORT:-5498}"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/16/bin 2>/dev/null || dirname "$(command -v postgres)")}"
SERVER="host=$DIR port=$PORT user=postgres"
SHOP="$SERVER dbname=shop"
PGRST_VER=v12.2.3
PGRST_URL="https://github.com/PostgREST/postgrest/releases/download/$PGRST_VER/postgrest-$PGRST_VER-linux-static-x64.tar.xz"

say() { printf '\033[1m%s\033[0m\n' "$*"; }
# Postgres refuses to run as root: run its tools as the postgres user when we are root.
as_pg() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
up() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

# ---- 1. the server
if [ ! -f "$DIR/data/PG_VERSION" ]; then
  say "initdb in $DIR/data"
  mkdir -p "$DIR"; [ "$(id -u)" = 0 ] && chown postgres "$DIR"
  as_pg "$PGBIN/initdb" -D "$DIR/data" -U postgres -A trust >/dev/null
fi
if ! as_pg "$PGBIN/pg_ctl" -D "$DIR/data" status >/dev/null 2>&1; then
  say "starting Postgres on $PORT"
  as_pg "$PGBIN/pg_ctl" -D "$DIR/data" -l "$DIR/log" -w \
    -o "-p $PORT -k $DIR -c listen_addresses=127.0.0.1" start >/dev/null
fi

# ---- 2. the database, from nothing
say "making the database"
psql "$SERVER" -qAt -v ON_ERROR_STOP=1 -c "drop database if exists shop with (force)" -c "create database shop" >/dev/null
run() { psql "$SHOP" -qAt -v ON_ERROR_STOP=1 "$@" >/dev/null; }
run -f "$ROOT/test/fixtures/supabase-shim.sql"
run -v after=false -f "$HERE/prep.sql"
say "applying $(ls "$ROOT"/supabase/migrations/*.sql | wc -l) migrations"
for f in "$ROOT"/supabase/migrations/*.sql; do
  run -f "$f" || { echo "migration failed: $f" >&2; exit 1; }
done
run -f "$ROOT/docs/audit/manager/0184b-credit-ask.sql"
run -v after=true -f "$HERE/prep.sql"

# ---- 3. the shop's rows
if [ -z "${NO_SEED:-}" ]; then
  say "seeding Mukasa Hardware"
  psql "$SHOP" -qAt -v ON_ERROR_STOP=1 -f "$HERE/seed.sql"
fi

# ---- 4. PostgREST and the front door
BIN="$DIR/bin"
if ! up 3000; then
  if [ ! -x "$BIN/postgrest" ]; then
    say "downloading PostgREST $PGRST_VER into $BIN"
    mkdir -p "$BIN"; curl -fsSL "$PGRST_URL" | tar -xJ -C "$BIN"
  fi
  cat > "$BIN/shop.conf" <<EOF
db-uri = "postgres://authenticator:shop@127.0.0.1:$PORT/shop"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "test-shop-secret-at-least-32-characters-long"
server-port = 3000
EOF
  say "starting PostgREST on :3000 (log $DIR/postgrest.log)"
  (cd "$BIN" && nohup ./postgrest shop.conf >"$DIR/postgrest.log" 2>&1 &)
  for _ in $(seq 30); do up 3000 && break; sleep 0.3; done
else
  # Already running: its schema cache is of the database just dropped.
  psql "$SHOP" -qAt -c "notify pgrst, 'reload schema'" >/dev/null
fi
if ! up 54321; then
  say "starting the front door on :54321 (log $DIR/serve.log)"
  (cd "$ROOT" && nohup node tools/test-shop/serve.cjs >"$DIR/serve.log" 2>&1 &)
  for _ in $(seq 30); do up 54321 && break; sleep 0.3; done
fi
sleep 1
say "ready: $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:54321/rest/v1/) from http://127.0.0.1:54321/rest/v1/"
