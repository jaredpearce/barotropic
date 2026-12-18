import { describe, expect, it } from 'vitest';
import { buildEvidenceId, parseEvidenceId } from './evidence-id';
import { generateDeterministicInsight, degradedInsight } from './generate';
import { aiInsightResponseSchema } from './schema';

describe('evidence ids', () => {
  it('round trips an evidence id', () => {
    const id = buildEvidenceId({
      source: 'NWS',
      variable: 'temperature',
      timestamp: '2026-11-03T12:00:00Z',
    });
    expect(parseEvidenceId(id)).toEqual({
      source: 'NWS',
      variable: 'temperature',
      timestamp: '2026-11-03T12:00:00.000Z',
    });
  });
});

describe('ai insight generation', () => {
  it('returns schema-valid insight with claims referencing known evidence', () => {
    const evidence = [
      {
        id: buildEvidenceId({
          source: 'NWS',
          variable: 'temperature',
          timestamp: '2026-11-03T12:00:00Z',
        }),
        source: 'NWS' as const,
        variable: 'temperature' as const,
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
        source: 'GFS' as const,
        variable: 'temperature' as const,
        timestamp: '2026-11-03T12:00:00.000Z',
        value: 21,
        runTime: null,
        retrievedAt: '2026-11-03T11:00:00.000Z',
        label: 'GFS',
      },
    ];
    const result = generateDeterministicInsight({
      locationLabel: 'Cary, NC',
      variable: 'temperature',
      evidence,
    });
    expect(aiInsightResponseSchema.safeParse(result).success).toBe(true);
    expect(result.claims.length).toBeGreaterThan(0);
    expect(result.claims[0].evidenceIds[0]).toBe(evidence[0].id);
  });

  it('returns schema-valid degraded fallback', () => {
    const result = degradedInsight('rate_limit');
    expect(result.meta).toEqual({ degraded: true, reason: 'rate_limit' });
    expect(aiInsightResponseSchema.safeParse(result).success).toBe(true);
  });
});
