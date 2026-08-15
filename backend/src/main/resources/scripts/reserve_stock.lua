-- KEYS[1] = "stock:{productId}"
-- ARGV[1] = quantity requested
--
-- Atomic check-and-decrement. This is the entire point of doing it in Lua rather than as a
-- Java-side GET-then-DECRBY: Redis executes a script as a single, uninterruptible command, so
-- there is no window between reading the count and acting on it for a second request to race
-- into — unlike the equivalent two-step version, which has exactly that window.
--
-- Returns:
--   -2  the key does not exist yet (never seeded, or evicted) — caller should fall back to
--       Postgres for the authoritative count, seed this key, and retry once
--   -1  the key exists and stock is genuinely insufficient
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
