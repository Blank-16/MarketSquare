-- KEYS[1] = stock counter
-- KEYS[2] = compensation marker
-- ARGV[1] = quantity to release
-- ARGV[2] = marker TTL in seconds

if redis.call('EXISTS', KEYS[2]) == 1 then
    return 0
end
if redis.call('EXISTS', KEYS[1]) == 0 then
    return -1
end
if not redis.call('SET', KEYS[2], '1', 'NX', 'EX', ARGV[2]) then
    return 0
end
redis.call('INCRBY', KEYS[1], ARGV[1])
return 1
