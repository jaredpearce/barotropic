import { describe, expect, it } from 'vitest';
import { emptyForecastValues } from '@/lib/forecast-workspace/db';
import {
  SHARE_SCHEMA_VERSION,
  encodeSharePayload,
  type ShareForecastPayload,
} from '@/lib/forecast-share/codec';
import { generateMetadata } from './page';

const payload: ShareForecastPayload = {
  v: SHARE_SCHEMA_VERSION,
  locationName: 'Boston, Massachusetts',
  validStart: '2026-11-03T12:00',
  values: {
    ...emptyForecastValues(),
    high: '25',
    low: '14',
    pop: '40',
    wind: 'SW 8 m/s',
    sky: 'Partly cloudy',
  },
  reasoning: 'Warm sector.',
  issuedAt: '2026-11-03T10:00:00.000Z',
};

describe('share page metadata', () => {
  it('builds OG metadata from the shared payload', async () => {
    const d = encodeSharePayload(payload);
    const metadata = await generateMetadata({ searchParams: { d } });
    expect(metadata.title).toContain('Boston, Massachusetts');
    expect((metadata.openGraph as any)?.images?.[0]?.url).toContain('/share/og?d=');
    expect((metadata.twitter as any)?.card).toBe('summary_large_image');
  });

  it('returns safe metadata for invalid payloads', async () => {
    const metadata = await generateMetadata({ searchParams: { d: 'bad' } });
    expect(metadata.title).toContain('Shared Forecast');
  });
});
