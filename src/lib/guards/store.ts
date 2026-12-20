import { Redis } from "@upstash/redis";

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  retryAfterSec: number;
}

export interface CounterStore {
  incrementWindow(
    key: string,
    limit: number,
    windowSec: number,
  ): Promise<RateLimitResult>;
  reserveSpend(key: string, amount: number, cap: number, ttlSec: number): Promise<boolean>;
  refundSpend(
    key: string,
    settledKey: string,
    refundAmount: number,
    ttlSec: number,
  ): Promise<boolean>;
  recordSpend(key: string, amount: number, ttlSec: number): Promise<void>;
  getSpend(key: string): Promise<number>;
}

const RESERVE_LUA = `
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
local amount = tonumber(ARGV[1])
local cap = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])
if not amount or amount <= 0 or not cap or cap < 0 or (current + amount) > cap then
  return 0
end
redis.call("INCRBY", KEYS[1], amount)
redis.call("EXPIRE", KEYS[1], ttl)
return 1
`;

const REFUND_LUA = `
local already = redis.call("GET", KEYS[2])
if already then
  return 0
end
local refund = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
redis.call("SET", KEYS[2], "1", "EX", ttl)
if refund and refund > 0 then
  local current = tonumber(redis.call("GET", KEYS[1]) or "0")
  local nextVal = current - refund
  if nextVal < 0 then
    nextVal = 0
  end
  redis.call("SET", KEYS[1], tostring(nextVal), "EX", ttl)
end
return 1
`;

const INCR_WINDOW_LUA = `
local count = redis.call("INCR", KEYS[1])
local ttl = tonumber(ARGV[1])
if count == 1 then
  redis.call("EXPIRE", KEYS[1], ttl)
end
local remaining = redis.call("TTL", KEYS[1])
if remaining < 1 then
  remaining = ttl
end
return { count, remaining }
`;

export class UpstashCounterStore implements CounterStore {
  private readonly redis: Redis;

  constructor(url: string, token: string) {
    this.redis = new Redis({ url, token });
  }

  async incrementWindow(
    key: string,
    limit: number,
    windowSec: number,
  ): Promise<RateLimitResult> {
    const result = (await this.redis.eval(
      INCR_WINDOW_LUA,
      [key],
      [String(windowSec)],
    )) as [number, number];
    const count = Number(result?.[0] ?? 1);
    const retryAfterSec = Math.max(1, Number(result?.[1] ?? windowSec));
    return {
      allowed: count <= limit,
      count,
      retryAfterSec,
    };
  }

  async reserveSpend(
    key: string,
    amount: number,
    cap: number,
    ttlSec: number,
  ): Promise<boolean> {
    const intAmount = Math.ceil(amount);
    const intCap = Math.floor(cap);
    const res = await this.redis.eval(
      RESERVE_LUA,
      [key],
      [String(intAmount), String(intCap), String(ttlSec)],
    );
    return Number(res) === 1;
  }

  async refundSpend(
    key: string,
    settledKey: string,
    refundAmount: number,
    ttlSec: number,
  ): Promise<boolean> {
    const intRefund = Math.max(0, Math.floor(refundAmount));
    const res = await this.redis.eval(
      REFUND_LUA,
      [key, settledKey],
      [String(intRefund), String(ttlSec)],
    );
    return Number(res) === 1;
  }

  async recordSpend(key: string, amount: number, ttlSec: number): Promise<void> {
    const intAmount = Math.ceil(amount);
    if (intAmount <= 0) return;
    await this.redis.incrby(key, intAmount);
    await this.redis.expire(key, ttlSec);
  }

  async getSpend(key: string): Promise<number> {
    const raw = await this.redis.get<number | string | null>(key);
    return Number(raw ?? 0);
  }
}

interface WindowEntry {
  count: number;
  expiresAt: number;
}

export class InMemoryCounterStore implements CounterStore {
  private readonly windows = new Map<string, WindowEntry>();
  private readonly spend = new Map<string, { value: number; expiresAt: number }>();
  private readonly settled = new Set<string>();
  private readonly now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  async incrementWindow(
    key: string,
    limit: number,
    windowSec: number,
  ): Promise<RateLimitResult> {
    const ts = this.now();
    const existing = this.windows.get(key);
    if (!existing || existing.expiresAt <= ts) {
      this.windows.set(key, { count: 1, expiresAt: ts + windowSec * 1000 });
      return { allowed: 1 <= limit, count: 1, retryAfterSec: windowSec };
    }
    existing.count += 1;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.expiresAt - ts) / 1000),
    );
    return {
      allowed: existing.count <= limit,
      count: existing.count,
      retryAfterSec,
    };
  }

  async reserveSpend(
    key: string,
    amount: number,
    cap: number,
    ttlSec: number,
  ): Promise<boolean> {
    const ts = this.now();
    const intAmount = Math.ceil(amount);
    const intCap = Math.floor(cap);
    if (!Number.isFinite(intAmount) || intAmount <= 0 || intCap < 0) {
      return false;
    }

    const existing = this.spend.get(key);
    const current =
      existing && existing.expiresAt > ts ? existing.value : 0;

    if (current + intAmount > intCap) {
      return false;
    }

    this.spend.set(key, {
      value: current + intAmount,
      expiresAt: ts + ttlSec * 1000,
    });
    return true;
  }

  async refundSpend(
    key: string,
    settledKey: string,
    refundAmount: number,
    ttlSec: number,
  ): Promise<boolean> {
    if (this.settled.has(settledKey)) {
      return false;
    }
    this.settled.add(settledKey);
    const intRefund = Math.max(0, Math.floor(refundAmount));
    if (intRefund > 0) {
      const ts = this.now();
      const existing = this.spend.get(key);
      const current =
        existing && existing.expiresAt > ts ? existing.value : 0;
      this.spend.set(key, {
        value: Math.max(0, current - intRefund),
        expiresAt: ts + ttlSec * 1000,
      });
    }
    return true;
  }

  async recordSpend(key: string, amount: number, ttlSec: number): Promise<void> {
    const ts = this.now();
    const intAmount = Math.ceil(amount);
    if (intAmount <= 0) return;
    const existing = this.spend.get(key);
    const current =
      existing && existing.expiresAt > ts ? existing.value : 0;
    this.spend.set(key, {
      value: current + intAmount,
      expiresAt: ts + ttlSec * 1000,
    });
  }

  async getSpend(key: string): Promise<number> {
    const ts = this.now();
    const existing = this.spend.get(key);
    if (!existing || existing.expiresAt <= ts) {
      return 0;
    }
    return existing.value;
  }
}

let cachedProdStore: UpstashCounterStore | null = null;

/**
 * Lazily returns the configured counter store.
 * Returns null in production when Upstash Redis credentials are missing so
 * callers fail closed for paid AI and report creation operations.
 */
export function getConfiguredCounterStore(): CounterStore | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (url && token) {
    if (!cachedProdStore) {
      cachedProdStore = new UpstashCounterStore(url, token);
    }
    return cachedProdStore;
  }

  return null;
}
