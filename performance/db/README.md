# Database checks

Executable checks for the catalog search index (migration V31) and the guarded stock decrement. They
need a PostgreSQL server with the `pg_trgm` and `uuid-ossp` extensions and
`pip install "psycopg[binary]"`.

| File                           | Purpose                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `seed_catalog.sql`             | Deterministic synthetic catalog (default 200,000 products, 500 sellers).                                                                          |
| `bench_search.py`              | Times the pre-V31 and V31 keyword-search query shapes with `EXPLAIN (ANALYZE)`. `--generic` forces generic prepared-statement plans.              |
| `verify_search_parity.py`      | Confirms the V31 column returns the same products as the old predicate and that its triggers keep it current.                                     |
| `inventory_contention.py`      | Concurrent buyers against one SKU: no oversell, plus hot-row versus spread throughput.                                                            |
| `lock_order_deadlock.py`       | Forces two carts that share a product to interleave and compares the old lock order (deadlocks) with the product-first order used now (does not). |
| `verify_reconciliation.py`     | Healthy order and payment lifecycles yield no rows from `v_payment_order_drift`; each drift type is reported once.                                |
| `seed_commerce.sql`            | Buyers, orders, order items and reviews with skewed popularity, on top of the catalog seed.                                                       |
| `bench_indexes.py`             | Times the queries behind order, seller-order, review and image loads; run before and after the index migration.                                   |
| `check_foreign_key_indexes.py` | Fails when a foreign key has no supporting index, apart from a reviewed allowlist.                                                                |
| `run_checks.sh`                | Applies all migrations to a scratch database, seeds it and runs the checks above.                                                                 |

To compare before and after, apply migrations up to V30, seed, run `bench_search.py DSN baseline`,
apply V31, then run `bench_search.py DSN indexed`.

These measure the database in isolation on whatever hardware runs them. They are not a substitute for
the k6 journeys in `performance/` against a deployed stack.
