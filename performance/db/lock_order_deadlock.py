#!/usr/bin/env python3
"""Reproduces the row-lock cycle between checkouts that touch the same product's variants.

Checkout decrements a variant row and then the product's aggregate stock row for every cart line.
A cart with two variants of one product therefore locks variant A, product, variant B, while a
cart with only variant B locks variant B, then product. Each can end up holding what the other needs.

Two lock orders are compared:
  variant_then_product  : the order OrderServiceImpl used before the lock-order change
  product_then_variants : product row first, then variants in ascending id order

Usage: lock_order_deadlock.py DSN [--rounds 20]
Exit status is non-zero if the product-first order ever deadlocks.
"""
import argparse
import threading

import psycopg
from psycopg import errors

DEC_VARIANT = "update product_variants set stock_quantity = stock_quantity - 1 where id = %s and stock_quantity >= 1"
DEC_PRODUCT = "update products set stock_quantity = stock_quantity - 1 where id = %s and stock_quantity >= 1"


def setup(conn):
    seller = conn.execute("select id from sellers limit 1").fetchone()[0]
    category = conn.execute("select id from categories limit 1").fetchone()[0]
    pid = conn.execute(
        """insert into products (id, seller_id, category_id, title, description, price, stock_quantity, status, brand)
           values (gen_random_uuid(), %s, %s, 'lock probe', 'probe', 10, 1000, 'DRAFT', 'probe') returning id""",
        (seller, category),
    ).fetchone()[0]
    variants = []
    for i in range(2):
        variants.append(
            conn.execute(
                "insert into product_variants (id, product_id, sku, name, price, stock_quantity) "
                "values (gen_random_uuid(), %s, %s, 'v', 10, 1000) returning id",
                (pid, f"LOCK-{pid}-{i}"),
            ).fetchone()[0]
        )
    conn.commit()
    return pid, sorted(variants)


def one_round(dsn, strategy, pid, v1, v2):
    """Cart A holds variants v1 and v2; cart B holds only v2. Returns the number of deadlocks."""
    a_has_first_locks = threading.Event()
    b_has_v2 = threading.Event()
    deadlocks = []

    def cart_a():
        with psycopg.connect(dsn) as conn:
            try:
                if strategy == "variant_then_product":
                    conn.execute(DEC_VARIANT, (v1,))
                    conn.execute(DEC_PRODUCT, (pid,))
                    a_has_first_locks.set()
                    b_has_v2.wait(5)
                    conn.execute(DEC_VARIANT, (v2,))
                else:
                    conn.execute(DEC_PRODUCT, (pid,))
                    conn.execute(DEC_VARIANT, (v1,))
                    a_has_first_locks.set()
                    conn.execute(DEC_VARIANT, (v2,))
                conn.commit()
            except errors.DeadlockDetected:
                deadlocks.append("A")
                conn.rollback()
            finally:
                a_has_first_locks.set()

    def cart_b():
        with psycopg.connect(dsn) as conn:
            try:
                if strategy == "variant_then_product":
                    conn.execute(DEC_VARIANT, (v2,))
                    b_has_v2.set()
                    a_has_first_locks.wait(5)
                    conn.execute(DEC_PRODUCT, (pid,))
                else:
                    a_has_first_locks.wait(5)
                    conn.execute(DEC_PRODUCT, (pid,))
                    conn.execute(DEC_VARIANT, (v2,))
                conn.commit()
            except errors.DeadlockDetected:
                deadlocks.append("B")
                conn.rollback()
            finally:
                b_has_v2.set()

    threads = [threading.Thread(target=cart_a), threading.Thread(target=cart_b)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(30)
    return len(deadlocks)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dsn")
    parser.add_argument("--rounds", type=int, default=20)
    args = parser.parse_args()
    with psycopg.connect(args.dsn) as admin:
        pid, (v1, v2) = setup(admin)
        try:
            admin.execute("set deadlock_timeout = '200ms'") if False else None
            results = {}
            for strategy in ("variant_then_product", "product_then_variants"):
                results[strategy] = sum(one_round(args.dsn, strategy, pid, v1, v2) for _ in range(args.rounds))
                print(f"{strategy:22}: {results[strategy]} deadlock(s) in {args.rounds} rounds")
        finally:
            admin.rollback()
            admin.execute("delete from product_variants where product_id = %s", (pid,))
            admin.execute("delete from products where id = %s", (pid,))
            admin.commit()
    raise SystemExit(1 if results["product_then_variants"] else 0)


if __name__ == "__main__":
    main()
