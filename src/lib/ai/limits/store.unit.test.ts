import { describe, expect, it, afterEach } from 'vitest';
import { checkDailySpendCap, checkRateLimit, resetLimitStoreForTests } from './store';

afterEach(() => resetLimitStoreForTests());

describe('ai limits', () => {
  it('enforces rate limit', () => {
    const first = checkRateLimit('c1', 2);
    const second = checkRateLimit('c1', 2);
    const third = checkRateLimit('c1', 2);
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
    expect(third.reason).toBe('rate_limit');
  });

  it('enforces daily spend cap', () => {
    const first = checkDailySpendCap('c2', 1);
    const second = checkDailySpendCap('c2', 1);
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);
    expect(second.reason).toBe('spend_cap');
  });
});
