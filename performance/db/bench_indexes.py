#!/usr/bin/env python3
"""Times the queries behind order, seller-order, review and cleanup screens on a seeded database.

Usage: bench_indexes.py DSN [--runs N]
Run it after seed_catalog.sql and seed_commerce.sql, before and after the index migration. Each query
mirrors the SQL Hibernate generates for the repository method named in the label.
"""
import argparse
import json
import statistics

import psycopg

QUERIES = [
    (
        "ProductImage load for a page of 20 products",
        "select * from product_images where product_id = any(%(products)s) order by display_order",
    ),
    (
        "Product detail with images (fetch join)",
        "select p.id, i.url from products p left join product_images i on i.product_id = p.id "
        "where p.id = %(review_product)s",
    ),
    (
        "seller lookup by user id",
        "select * from sellers where user_id = %(seller_user)s",
    ),
    ("OrderItem load for one order", "select * from order_items where order_id = %(order)s"),
    (
        "OrderItem load for a page of 20 orders",
        "select * from order_items where order_id = any(%(orders)s)",
    ),
    (
        "findByBuyerId, newest first",
        "select * from orders where buyer_id = %(buyer)s order by created_at desc fetch first 20 rows only",
    ),
    (
        "findByBuyerIdAndStatus, newest first",
        "select * from orders where buyer_id = %(buyer)s and status = 'DELIVERED' "
        "order by created_at desc fetch first 20 rows only",
    ),
    (
        "findBySellerId, busiest seller",
        "select distinct o.id, o.created_at from orders o join order_items i on o.id = i.order_id "
        "where i.seller_id = %(top_seller)s order by o.created_at desc fetch first 20 rows only",
    ),
    (
        "findBySellerId count, busiest seller",
        "select count(distinct o.id) from orders o join order_items i on o.id = i.order_id "
        "where i.seller_id = %(top_seller)s",
    ),
    (
        "findBySellerId, median seller",
        "select distinct o.id, o.created_at from orders o join order_items i on o.id = i.order_id "
        "where i.seller_id = %(median_seller)s order by o.created_at desc fetch first 20 rows only",
    ),
    (
        "findDeliveredItems",
        "select oi.* from order_items oi join orders o on o.id = oi.order_id "
        "where oi.product_id = %(product)s and o.buyer_id = %(buyer)s and o.status = 'DELIVERED'",
    ),
    (
        "findByProductId reviews, newest first",
        "select * from reviews where product_id = %(review_product)s order by created_at desc "
        "fetch first 20 rows only",
    ),
    (
        "reviews count for a product",
        "select count(*) from reviews where product_id = %(review_product)s",
    ),
    (
        "findAverageRatingForSeller",
        "select avg(r.rating) from reviews r, products p where r.product_id = p.id "
        "and p.seller_id = %(top_seller)s and r.moderation_status = 'APPROVED'",
    ),
    (
        "stale pending order sweep",
        "select * from orders where status = 'PENDING' and stripe_payment_intent_id is null "
        "and created_at < now() - interval '30 minutes'",
    ),
]


def scalar(conn, sql):
    return conn.execute(sql).fetchone()[0]


def parameters(conn):
    buyer = scalar(
        conn,
        "select buyer_id from orders group by buyer_id order by count(*) desc limit 1",
    )
    orders = [row[0] for row in conn.execute(
        "select id from orders where buyer_id = %s order by created_at desc limit 20", (buyer,))]
    return {
        "buyer": buyer,
        "order": orders[0],
        "orders": orders,
        "top_seller": scalar(conn, "select seller_id from order_items group by seller_id order by count(*) desc limit 1"),
        "median_seller": scalar(
            conn,
            "select seller_id from (select seller_id, count(*) c from order_items group by seller_id) s "
            "order by c offset (select count(distinct seller_id) / 2 from order_items) limit 1",
        ),
        "product": scalar(
            conn,
            "select oi.product_id from order_items oi join orders o on o.id = oi.order_id "
            "where o.buyer_id = %s and o.status = 'DELIVERED' limit 1" % ("'" + str(buyer) + "'"),
        ),
        "products": [row[0] for row in conn.execute(
            "select id from products where status = 'PUBLISHED' order by created_at desc limit 20")],
        "seller_user": scalar(conn, "select user_id from sellers order by id desc limit 1"),
        "review_product": scalar(
            conn, "select product_id from reviews group by product_id order by count(*) desc limit 1"
        ),
    }


def timed(conn, sql, params, runs):
    times, plan = [], None
    for _ in range(runs):
        doc = conn.execute("explain (analyze, format json) " + sql, params).fetchone()[0]
        doc = json.loads(doc) if isinstance(doc, str) else doc
        times.append(doc[0]["Execution Time"])
        plan = doc[0]["Plan"]
    return statistics.median(times), plan


def scans(plan):
    found = [plan["Node Type"]] if "Scan" in plan["Node Type"] else []
    for child in plan.get("Plans", []):
        found += scans(child)
    return found


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dsn")
    parser.add_argument("--runs", type=int, default=5)
    args = parser.parse_args()
    with psycopg.connect(args.dsn, autocommit=True, prepare_threshold=None) as conn:
        params = parameters(conn)
        counts = {t: scalar(conn, f"select count(*) from {t}") for t in ("orders", "order_items", "reviews", "product_images")}
        print("rows:", counts)
        print(f"{'query':42} {'p50 ms':>9}  scans")
        for label, sql in QUERIES:
            p50, plan = timed(conn, sql, params, args.runs)
            print(f"{label:42} {p50:9.1f}  {','.join(sorted(set(scans(plan))))}")


if __name__ == "__main__":
    main()
