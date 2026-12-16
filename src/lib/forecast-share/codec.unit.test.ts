import { describe, expect, it } from 'vitest';
import { emptyForecastValues } from '@/lib/forecast-workspace/db';
import {
  SHARE_SCHEMA_VERSION,
  buildSharePath,
  buildShareUrl,
  decodeSharePayload,
  encodeSharePayload,
  isSharePayloadTooLarge,
  sharePayloadFromDraft,
  summarizeSharePayload,
  type ShareForecastPayload,
} from './codec';

function samplePayload(overrides: Partial<ShareForecastPayload> = {}): ShareForecastPayload {
  return {
    v: SHARE_SCHEMA_VERSION,
    locationName: 'Boston, Massachusetts',
    latitude: 42.3601,
    longitude: -71.0589,
    validStart: '2026-11-03T12:00',
    values: {
      ...emptyForecastValues(),
      high: '25',
      low: '14',
      pop: '40',
      wind: 'SW 8 m/s',
      sky: 'Partly cloudy',
      hazards: 'None',
    },
    reasoning: 'Warm sector ahead of a cold front.',
    issuedAt: '2026-11-03T10:00:00.000Z',
    revisionNumber: 2,
    mode: 'met',
    ...overrides,
  };
}

describe('share payload codec', () => {
  it('round-trips a full payload', () => {
    const payload = samplePayload();
    const encoded = encodeSharePayload(payload);
    expect(decodeSharePayload(encoded)).toEqual(payload);
  });

  it('round-trips without optional fields', () => {
    const payload = samplePayload({
      latitude: undefined,
      longitude: undefined,
      revisionNumber: undefined,
      mode: undefined,
      values: { ...emptyForecastValues(), high: '10' },
      reasoning: '',
    });
    expect(decodeSharePayload(encodeSharePayload(payload))).toEqual(payload);
  });

  it('builds a share URL that reconstructs the same forecast', () => {
    const payload = samplePayload();
    const url = buildShareUrl('https://barotropic.app', payload);
    const parsed = new URL(url);
    expect(parsed.pathname).toBe('/share');
    expect(decodeSharePayload(parsed.searchParams.get('d'))).toEqual(payload);
  });

  it('rejects invalid, unknown-version, and oversized input', () => {
    expect(decodeSharePayload(null)).toBeNull();
    expect(decodeSharePayload('not-base64')).toBeNull();
    expect(decodeSharePayload('a'.repeat(8001))).toBeNull();

    const badVersion = encodeSharePayload(samplePayload()).replace(/./, (c) => c); // keep shape but mutate JSON
    const bytes = Buffer.from(
      JSON.stringify({
        v: 999,
        ln: 'X',
        vs: '2026-11-03T12:00',
        va: emptyForecastValues(),
        rs: '',
        ia: '2026-11-03T10:00:00.000Z',
      }),
      'utf8',
    );
    const encodedBad = bytes.toString('base64url');
    expect(decodeSharePayload(encodedBad)).toBeNull();
    expect(decodeSharePayload(badVersion)).not.toBeNull();
  });

  it('rejects malformed payload shapes safely', () => {
    const bad = Buffer.from(
      JSON.stringify({ v: 1, ln: 'X', vs: 'nope', va: {}, rs: '', ia: 'bad' }),
      'utf8',
    ).toString('base64url');
    expect(decodeSharePayload(bad)).toBeNull();
  });

  it('normalizes draft payloads and reports size', () => {
    const payload = sharePayloadFromDraft({
      locationName: 'Cary, NC',
      validStart: '2026-11-03T12:00',
      values: { ...emptyForecastValues(), high: '20' },
      reasoning: 'Test',
      issuedAt: '2026-11-03T10:00:00.000Z',
    });
    expect(payload.v).toBe(SHARE_SCHEMA_VERSION);
    expect(buildSharePath(payload)).toContain('/share?d=');
    expect(isSharePayloadTooLarge(payload).tooLarge).toBe(false);
  });

  it('summarizes key values without double-appending units', () => {
    expect(summarizeSharePayload(samplePayload())).toBe(
      'High 25°C · Low 14°C · PoP 40% · Partly cloudy',
    );
    expect(
      summarizeSharePayload(
        samplePayload({
          values: {
            ...emptyForecastValues(),
            high: '25°C',
            low: '14°C',
            pop: '40%',
            sky: 'Partly cloudy',
          },
        }),
      ),
    ).toBe('High 25°C · Low 14°C · PoP 40% · Partly cloudy');
    expect(summarizeSharePayload(samplePayload({ values: emptyForecastValues() }))).toBe(
      'Shared forecast',
    );
  });
});
