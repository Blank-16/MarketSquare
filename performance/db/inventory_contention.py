#!/usr/bin/env python3
"""Exercises the guarded stock decrement used by ProductVariantRepository under concurrent buyers.

It reproduces the statement `update product_variants set stock_quantity = stock_quantity - q
where id = ? and stock_quantity >= q` inside short transactions and checks two things:
  1. correctness: units sold never exceed initial stock and the final stock is never negative;
  2. hot-row behaviour: throughput of buyers contending on one SKU versus buyers on separate SKUs
     when each transaction holds the row lock for a realistic amount of non-database work.

Usage: inventory_contention.py DSN [--workers 32] [--stock 100] [--hold-ms 5]
It creates and deletes its own rows. Requires: pip install "psycopg[binary]".
"""
import argparse
import random
import threading
import time

import psycopg

DECREMENT = (
    "update product_variants set stock_quantity = stock_quantity - %s, version = version + 1 "
    "where id = %s and stock_quantity >= %s"
)


def setup(conn, skus, stock):
    seller = conn.execute("select id from sellers limit 1").fetchone()[0]
    category = conn.execute("select id from categories limit 1").fetchone()[0]
    ids = []
    for i in range(skus):
        pid = conn.execute(
            """insert into products (id, seller_id, category_id, title, description, price, stock_quantity, status, brand)
               values (gen_random_uuid(), %s, %s, 'contention probe', 'probe', 10, %s, 'DRAFT', 'probe') returning id""",
            (seller, category, stock),
        ).fetchone()[0]
        vid = conn.execute(
            "insert into product_variants (id, product_id, sku, name, price, stock_quantity) "
            "values (gen_random_uuid(), %s, %s, 'Standard', 10, %s) returning id",
            (pid, f"PROBE-{pid}", stock),
        ).fetchone()[0]
        ids.append((pid, vid))
    conn.commit()
    return ids


def cleanup(conn, ids):
    conn.execute("delete from product_variants where product_id = any(%s)", ([p for p, _ in ids],))
    conn.execute("delete from products where id = any(%s)", ([p for p, _ in ids],))
    conn.commit()


def worker(dsn, targets, attempts, hold_s, seed, sold, lock, latencies):
    rng = random.Random(seed)
    with psycopg.connect(dsn) as conn:
        for _ in range(attempts):
            variant = rng.choice(targets)
            qty = rng.choice([1, 1, 1, 2, 3])
            started = time.perf_counter()
            cur = conn.execute(DECREMENT, (qty, variant, qty))
            if cur.rowcount == 1:
                if hold_s:
                    time.sleep(hold_s)  # stands in for pricing, fraud checks and the outbox insert
                conn.commit()
                with lock:
                    sold[variant] = sold.get(variant, 0) + qty
            else:
                conn.rollback()
            with lock:
                latencies.append(time.perf_counter() - started)


def run(dsn, variants, workers, attempts, hold_s):
    sold, lock, latencies = {}, threading.Lock(), []
    threads = [
        threading.Thread(target=worker, args=(dsn, variants[i % len(variants):] + variants[: i % len(variants)] if len(variants) > 1 else variants, attempts, hold_s, i, sold, lock, latencies))
        for i in range(workers)
    ]
    start = time.perf_counter()
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return time.perf_counter() - start, sold, latencies


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dsn")
    parser.add_argument("--workers", type=int, default=32)
    parser.add_argument("--stock", type=int, default=100)
    parser.add_argument("--attempts", type=int, default=60)
    parser.add_argument("--hold-ms", type=float, default=5.0)
    args = parser.parse_args()
    hold = args.hold_ms / 1000

    with psycopg.connect(args.dsn) as admin:
        ids = setup(admin, args.workers + 1, args.stock)
        try:
            hot = [ids[0][1]]
            elapsed, sold, lat = run(args.dsn, hot, args.workers, args.attempts, hold)
            final = admin.execute("select stock_quantity from product_variants where id = %s", (hot[0],)).fetchone()[0]
            units = sold.get(hot[0], 0)
            ok = units + final == args.stock and final >= 0 and units <= args.stock
            print(f"oversell check  : stock={args.stock} sold={units} final={final} -> {'PASS' if ok else 'FAIL'}")

            # Throughput comparison with a large stock so no run is limited by sell-out.
            big = 10**6
            admin.execute("update product_variants set stock_quantity = %s", (big,))
            admin.commit()
            hot_s, hot_sold, hot_lat = run(args.dsn, [ids[0][1]], args.workers, args.attempts, hold)
            spread = [v for _, v in ids[1:]]
            spread_s, spread_sold, spread_lat = run(args.dsn, spread, args.workers, args.attempts, hold)
            n = args.workers * args.attempts
            q = lambda xs, p: sorted(xs)[int(len(xs) * p) - 1] * 1000
            print(f"hold per txn    : {args.hold_ms} ms, workers={args.workers}, attempts={n}")
            print(f"one hot SKU     : {n / hot_s:8.0f} purchases/s  p50={q(hot_lat, .5):7.1f} ms  p99={q(hot_lat, .99):7.1f} ms")
            print(f"spread over SKUs: {n / spread_s:8.0f} purchases/s  p50={q(spread_lat, .5):7.1f} ms  p99={q(spread_lat, .99):7.1f} ms")
            raise SystemExit(0 if ok else 1)
        finally:
            admin.rollback()
            cleanup(admin, ids)


if __name__ == "__main__":
    main()
