import { describe, expect, it } from 'vitest';
import { emptyForecastValues } from '@/lib/forecast-workspace/db';
import { SHARE_SCHEMA_VERSION, type ShareForecastPayload } from './codec';
import { formatMeteorologicalRows, formatPlainLanguageForecast } from './plain-language';

const payload: ShareForecastPayload = {
  v: SHARE_SCHEMA_VERSION,
  locationName: 'Boston',
  validStart: '2026-11-03T12:00',
  values: {
    ...emptyForecastValues(),
    high: '25',
    low: '14',
    pop: '40',
    wind: 'SW 8 m/s',
    sky: 'Cloudy',
    hazards: 'None',
  },
  reasoning: 'Reason',
  issuedAt: '2026-11-03T10:00:00.000Z',
};

describe('plain language formatter', () => {
  it('formats populated values', () => {
    const lines = formatPlainLanguageForecast(payload).join(' ');
    expect(lines).toContain('high near 25°C');
    expect(lines).toContain('Precipitation chance: 40%');
    expect(lines).toContain('Wind: SW 8 m/s');
  });

  it('handles missing values', () => {
    const lines = formatPlainLanguageForecast({ ...payload, values: emptyForecastValues() });
    expect(lines.join(' ')).toContain('not specified');
  });

  it('formats meteorological rows', () => {
    const rows = formatMeteorologicalRows(payload);
    expect(rows.find((r) => r.label === 'High')?.value).toBe('25°C');
  });
});
