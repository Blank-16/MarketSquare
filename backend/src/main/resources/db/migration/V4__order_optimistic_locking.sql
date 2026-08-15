-- Backs the @Version field added to the Order entity. Without this column, two transactions that
-- both load the same PENDING order before either commits (the checkout request itself, the async
-- payment-outcome saga, and the stale-order sweep can now all touch the same row) would both
-- believe they "won" the cancel/confirm race, based on nothing but an in-memory status check with
-- no database-level enforcement behind it. See Order.java and DESIGN.md, "Handling concurrent
-- sales at scale" for the specific bug this closes.
alter table orders add column version bigint not null default 0;
