#!/bin/sh
# Applies every Flyway migration to a scratch database with psql, seeds a synthetic catalog and runs
# the search and inventory checks. Never point it at a shared or production database.
#
# Usage: run_checks.sh postgresql://user:pass@host/scratch_db [products]
set -eu

DSN=${1:?usage: run_checks.sh DSN [products]}
PRODUCTS=${2:-200000}
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
MIGRATIONS="$HERE/../../backend/src/main/resources/db/migration"

for file in $(ls "$MIGRATIONS"/V*.sql | sort -V); do
  psql "$DSN" -v ON_ERROR_STOP=1 -q -1 -f "$file" >/dev/null
done
echo "applied $(ls "$MIGRATIONS"/V*.sql | wc -l | tr -d ' ') migrations"

psql "$DSN" -v ON_ERROR_STOP=1 -q -v products="$PRODUCTS" -f "$HERE/seed_catalog.sql"
psql "$DSN" -v ON_ERROR_STOP=1 -q -v orders=$((PRODUCTS / 2)) -v buyers=$((PRODUCTS / 10)) -v reviews=$((PRODUCTS / 4)) -f "$HERE/seed_commerce.sql"

python3 "$HERE/check_foreign_key_indexes.py" "$DSN"

python3 "$HERE/verify_search_parity.py" "$DSN"
python3 "$HERE/bench_search.py" "$DSN" indexed
python3 "$HERE/bench_indexes.py" "$DSN"
python3 "$HERE/inventory_contention.py" "$DSN"
python3 "$HERE/lock_order_deadlock.py" "$DSN"
python3 "$HERE/verify_reconciliation.py" "$DSN"
python3 "$HERE/verify_stripe_reconciliation.py" "$DSN"
