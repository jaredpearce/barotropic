import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { emptyForecastValues } from '@/lib/forecast-workspace/db';
import { SHARE_SCHEMA_VERSION, type ShareForecastPayload } from '@/lib/forecast-share/codec';
import ShareCard from './ShareCard';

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
    hazards: 'None',
  },
  reasoning: 'Warm sector ahead of a cold front.',
  issuedAt: '2026-11-03T10:00:00.000Z',
  revisionNumber: 2,
  mode: 'met',
};

describe('ShareCard', () => {
  it('shows unofficial notice and official links at top content', () => {
    render(<ShareCard payload={payload} />);
    expect(screen.getByText(/Unofficial forecast/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'NWS' })).toHaveAttribute(
      'href',
      'https://www.weather.gov/',
    );
    expect(screen.getByRole('link', { name: 'NHC' })).toHaveAttribute(
      'href',
      'https://www.nhc.noaa.gov/',
    );
  });

  it('toggles meteorological and plain language views', async () => {
    const user = userEvent.setup();
    render(<ShareCard payload={payload} />);

    expect(screen.getByRole('heading', { name: 'Meteorological forecast' })).toBeInTheDocument();
    expect(screen.getByText('25°C')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Plain language' }));
    expect(screen.getByRole('heading', { name: 'Plain language forecast' })).toBeInTheDocument();
    expect(screen.getByText(/Temperatures: high near 25°C, low around 14°C\./)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Meteorological' }));
    expect(screen.getByRole('heading', { name: 'Meteorological forecast' })).toBeInTheDocument();
  });
});
