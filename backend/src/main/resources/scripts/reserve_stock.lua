-- KEYS[1] = "stock:{productId}"
-- ARGV[1] = quantity requested
--
-- Redis executes this check-and-decrement atomically.
--
-- Returns:
--   -2  the key does not exist yet; caller should fall back to
--       Postgres for the authoritative count, seed this key, and retry once
--   -1  the key exists and stock is insufficient
--   N   (>= 0) reservation succeeded; N is the remaining stock after this decrement
local stock = redis.call('GET', KEYS[1])
if stock == false then
    return -2
end
stock = tonumber(stock)
local requested = tonumber(ARGV[1])
if stock < requested then
    return -1
end
redis.call('DECRBY', KEYS[1], requested)
return stock - requested
