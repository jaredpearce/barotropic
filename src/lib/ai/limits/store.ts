export interface LimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  reason?: 'rate_limit' | 'spend_cap';
}

interface Bucket {
  count: number;
  resetAt: number;
}

type Store = Map<string, Bucket>;

function getStore(): Store {
  const g = globalThis as typeof globalThis & { __barotropicAiLimitStore?: Store };
  g.__barotropicAiLimitStore ??= new Map();
  return g.__barotropicAiLimitStore;
}

function hit(key: string, limit: number, windowMs: number): LimitResult {
  const now = Date.now();
  const store = getStore();
  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    const bucket = { count: 1, resetAt: now + windowMs };
    store.set(key, bucket);
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt: bucket.resetAt };
  }
  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function checkRateLimit(clientKey: string, limitPerMinute: number): LimitResult {
  const result = hit(`rl:${clientKey}`, limitPerMinute, 60_000);
  return result.allowed ? result : { ...result, reason: 'rate_limit' };
}

export function checkDailySpendCap(clientKey: string, dailyRequests: number): LimitResult {
  const now = new Date();
  const utcDay = now.toISOString().slice(0, 10);
  const nextUtcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const windowMs = Math.max(1, nextUtcMidnight - Date.now());
  const result = hit(`cap:${utcDay}:${clientKey}`, dailyRequests, windowMs);
  return result.allowed ? result : { ...result, reason: 'spend_cap' };
}

export function resetLimitStoreForTests() {
  getStore().clear();
}
