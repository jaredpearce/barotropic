import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../tests/utils/render';
import { HourlyForecast } from './HourlyForecast';
import type { NormalizedWeatherRecord } from '@/lib/schemas/normalized';

const POINT = { latitude: 35.7915, longitude: -78.7811 };
const NOW = new Date('2026-11-03T09:37:00Z');

function forecastRecord(
  timestamp: string,
  overrides: Partial<NormalizedWeatherRecord> = {},
): NormalizedWeatherRecord {
  return {
    source: 'Open-Meteo',
    timestamp,
    retrievedAt: '2026-11-03T12:00:00Z',
    runTime: null,
    temperatureC: 20,
    precipitationProbabilityPercent: 35,
    weatherCode: 61,
    windSpeedMps: 5,
    isDaytime: true,
    ...overrides,
  };
}

function forecastResponse(
  hours: NormalizedWeatherRecord[],
  utcOffsetSeconds = 0,
  hrrrHours?: NormalizedWeatherRecord[],
) {
  return Response.json({
    models: {
      gfs: {
        hourly: hours,
        utcOffsetSeconds,
        retrievedAt: '2026-11-03T12:00:00Z',
        timezone: 'UTC',
      },
      ...(hrrrHours ? { hrrr: { hourly: hrrrHours, utcOffsetSeconds } } : {}),
    },
    modelErrors: hrrrHours ? {} : { hrrr: 'HRRR unavailable.' },
  });
}

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('HourlyForecast integration', () => {
  it('Use Case: loads hourly weather data and renders formatted forecast rows', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(forecastResponse([forecastRecord('2026-11-03T09:00')]));
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <HourlyForecast latitude={POINT.latitude} longitude={POINT.longitude} now={NOW} />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading hourly forecast');
    expect(
      await screen.findByRole('listitem', {
        name: '9:00 AM forecast 68° rain',
      }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Hourly forecast · 24h local' })).getByText('35%'),
    ).toBeInTheDocument();
    expect(screen.getByText('10 kt')).toBeInTheDocument();

    const requestedUrl = new URL(fetchMock.mock.calls[0][0] as URL);
    expect(requestedUrl.pathname).toBe('/api/open-meteo/forecast');
    expect(requestedUrl.searchParams.get('lat')).toBe('35.7915');
    expect(requestedUrl.searchParams.get('lon')).toBe('-78.7811');
    expect(requestedUrl.searchParams.get('models')).toBe('gfs,hrrr');
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });

  it('Use Case: shows live 24-hour QPF and peak precipitation probability for each model', async () => {
    const makeDay = (hourlyPrecipitationMm: (index: number) => number) =>
      Array.from({ length: 24 }, (_, index) => {
        const timestamp = new Date(Date.parse('2026-11-03T09:00:00Z') + index * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 16);
        return forecastRecord(timestamp, {
          precipitationMm: hourlyPrecipitationMm(index),
          precipitationProbabilityPercent: index === 12 ? 40 : 20,
        });
      });
    const gfsHours = makeDay(() => 1);
    const hrrrHours = makeDay((index) => (index < 6 ? 2 : 0)).map((hour, index) =>
      forecastRecord(hour.timestamp, {
        ...hour,
        precipitationProbabilityPercent: index === 5 ? 70 : 25,
      }),
    );
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(forecastResponse(gfsHours, 0, hrrrHours)));

    renderWithProviders(
      <HourlyForecast latitude={POINT.latitude} longitude={POINT.longitude} now={NOW} />,
    );

    const guidance = await screen.findByRole('list', { name: 'Model guidance' });
    expect(within(guidance).getByText('0.94 in')).toBeInTheDocument();
    expect(within(guidance).getByText('0.47 in')).toBeInTheDocument();
    expect(within(guidance).getByText('40%')).toBeInTheDocument();
    expect(within(guidance).getByText('70%')).toBeInTheDocument();
    expect(within(guidance).getByText('12:00 PM UTC')).toBeInTheDocument();
  });

  it('Use Case: updates the 24-hour forecast to metric when selected', async () => {
    window.localStorage.setItem('barotropic.unit-system', 'metric');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          forecastResponse([forecastRecord('2026-11-03T09:00', { windSpeedMps: 5 })]),
        ),
    );

    renderWithProviders(
      <HourlyForecast latitude={POINT.latitude} longitude={POINT.longitude} now={NOW} />,
    );

    expect(
      await screen.findByRole('listitem', { name: '9:00 AM forecast 20° rain' }),
    ).toBeInTheDocument();
    expect(screen.getByText('°C')).toBeInTheDocument();
    expect(screen.getByText('5 m/s')).toBeInTheDocument();
  });

  it('Use Case: starts at the current hour and hides earlier forecast hours', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          forecastResponse([
            forecastRecord('2026-11-03T08:00'),
            forecastRecord('2026-11-03T09:00'),
            forecastRecord('2026-11-03T11:00'),
          ]),
        ),
    );

    renderWithProviders(
      <HourlyForecast latitude={POINT.latitude} longitude={POINT.longitude} now={NOW} />,
    );

    expect(
      await screen.findByRole('listitem', { name: '9:00 AM forecast 68° rain' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('listitem', { name: '11:00 AM forecast 68° rain' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('listitem', { name: '8:00 AM forecast 68° rain' })).toBeNull();
  });

  it('Use Case: applies the location offset when choosing the current hour', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          forecastResponse(
            [
              forecastRecord('2026-11-02T20:00'),
              forecastRecord('2026-11-02T21:00'),
              forecastRecord('2026-11-02T22:00'),
            ],
            -5 * 60 * 60,
          ),
        ),
    );

    renderWithProviders(
      <HourlyForecast
        latitude={POINT.latitude}
        longitude={POINT.longitude}
        now={new Date('2026-11-03T02:37:00Z')}
      />,
    );

    expect(
      await screen.findByRole('listitem', { name: '9:00 PM forecast 68° rain' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('listitem', { name: '10:00 PM forecast 68° rain' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('listitem', { name: '8:00 PM forecast 68° rain' })).toBeNull();
  });

  it('Use Case: uses the provider day/night flag for the row icon', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          forecastResponse([forecastRecord('2026-11-03T09:00', { isDaytime: false })]),
        ),
    );

    renderWithProviders(
      <HourlyForecast latitude={POINT.latitude} longitude={POINT.longitude} now={NOW} />,
    );

    expect(await screen.findByRole('img', { name: 'Night conditions' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Day conditions' })).toBeNull();
  });

  it('Use Case: shows an empty state when the forecast has no hours', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(forecastResponse([])));

    renderWithProviders(
      <HourlyForecast latitude={POINT.latitude} longitude={POINT.longitude} now={NOW} />,
    );

    expect(
      await screen.findByText('No hourly forecast available for this location.'),
    ).toBeInTheDocument();
  });

  it('Use Case: retries after the hourly forecast request fails', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ error: 'Provider unavailable' }, { status: 502 }))
      .mockResolvedValueOnce(forecastResponse([forecastRecord('2026-11-03T10:00')]));
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <HourlyForecast latitude={POINT.latitude} longitude={POINT.longitude} now={NOW} />,
    );

    const hourlyForecast = screen.getByRole('region', {
      name: 'Hourly forecast · 24h local',
    });
    expect(await within(hourlyForecast).findByRole('alert')).toHaveTextContent(
      'Unable to load the hourly forecast',
    );
    await user.click(within(hourlyForecast).getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('listitem', {
        name: '10:00 AM forecast 68° rain',
      }),
    ).toBeInTheDocument();
  });

  it('Use Case: updates hourly forecast when the selected location changes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(forecastResponse([forecastRecord('2026-11-03T09:00')]))
      .mockResolvedValueOnce(
        forecastResponse([forecastRecord('2026-11-03T10:00', { temperatureC: 15 })]),
      );
    vi.stubGlobal('fetch', fetchMock);

    const { rerender } = renderWithProviders(
      <HourlyForecast latitude={POINT.latitude} longitude={POINT.longitude} now={NOW} />,
    );
    expect(
      await screen.findByRole('listitem', {
        name: '9:00 AM forecast 68° rain',
      }),
    ).toBeInTheDocument();

    rerender(<HourlyForecast latitude={40.7128} longitude={-74.006} now={NOW} />);

    expect(
      await screen.findByRole('listitem', {
        name: '10:00 AM forecast 59° rain',
      }),
    ).toBeInTheDocument();
  });
});
