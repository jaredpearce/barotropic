import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildEvidenceId } from '@/lib/ai/evidence-id';
import { aiInsightResponseSchema } from '@/lib/ai/schema';
import { resetLimitStoreForTests } from '@/lib/ai/limits/store';
import { POST } from './route';

function request(body: unknown, ip = '127.0.0.1') {
  return new Request('http://localhost/api/ai/forecast-insight', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
}

const evidence = [
  {
    id: buildEvidenceId({
      source: 'NWS',
      variable: 'temperature',
      timestamp: '2026-11-03T12:00:00Z',
    }),
    source: 'NWS',
    variable: 'temperature',
    timestamp: '2026-11-03T12:00:00.000Z',
    value: 20,
    runTime: null,
    retrievedAt: '2026-11-03T11:00:00.000Z',
    label: 'NWS',
  },
  {
    id: buildEvidenceId({
      source: 'GFS',
      variable: 'temperature',
      timestamp: '2026-11-03T12:00:00Z',
    }),
    source: 'GFS',
    variable: 'temperature',
    timestamp: '2026-11-03T12:00:00.000Z',
    value: 22,
    runTime: null,
    retrievedAt: '2026-11-03T11:05:00.000Z',
    label: 'GFS',
  },
];

afterEach(() => {
  resetLimitStoreForTests();
  vi.unstubAllEnvs();
});

describe('POST /api/ai/forecast-insight', () => {
  it('returns schema-valid insight JSON', async () => {
    const response = await POST(
      request({ locationLabel: 'Cary, NC', variable: 'temperature', evidence }),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(aiInsightResponseSchema.safeParse(body).success).toBe(true);
    expect(body.claims.length).toBeGreaterThan(0);
    expect(body.claims[0].evidenceIds).toContain(evidence[0].id);
  });

  it('rejects invalid requests', async () => {
    const response = await POST(request({ variable: 'temperature', evidence: [] }));
    expect(response.status).toBe(400);
  });

  it('enforces rate limit and returns schema-valid degraded response', async () => {
    vi.stubEnv('AI_RATE_LIMIT_PER_MINUTE', '1');
    await POST(
      request({ locationLabel: 'Cary, NC', variable: 'temperature', evidence }, '203.0.113.9'),
    );
    const response = await POST(
      request({ locationLabel: 'Cary, NC', variable: 'temperature', evidence }, '203.0.113.9'),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(aiInsightResponseSchema.safeParse(body).success).toBe(true);
    expect(body.meta).toEqual({ degraded: true, reason: 'rate_limit' });
  });

  it('enforces daily spend cap and returns schema-valid degraded response', async () => {
    vi.stubEnv('AI_DAILY_REQUEST_CAP', '1');
    await POST(
      request({ locationLabel: 'Cary, NC', variable: 'temperature', evidence }, '198.51.100.2'),
    );
    const response = await POST(
      request({ locationLabel: 'Cary, NC', variable: 'temperature', evidence }, '198.51.100.2'),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(aiInsightResponseSchema.safeParse(body).success).toBe(true);
    expect(body.meta).toEqual({ degraded: true, reason: 'spend_cap' });
  });
});
