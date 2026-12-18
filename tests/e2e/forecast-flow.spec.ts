import { test, expect } from '@playwright/test';

declare global {
  interface Window {
    __copiedShareUrl: string;
  }
}

test('Use Case: create, reload, edit, and share a forecast', async ({ page }) => {
  await page.addInitScript(() => {
    // deterministic clipboard for share flow
    window.__copiedShareUrl = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          window.__copiedShareUrl = text;
        },
      },
    });
  });

  await page.route('**/api/geocode?**', (route) =>
    route.fulfill({
      json: {
        results: [
          {
            id: '1',
            name: 'Cary',
            admin1: 'North Carolina',
            country: 'US',
            latitude: 35.7915,
            longitude: -78.7811,
          },
        ],
      },
    }),
  );
  await page.route('**/api/nws/point?**', (route) =>
    route.fulfill({
      json: {
        forecast: [],
        hourly: [],
        timeZone: 'America/New_York',
        stationId: 'KRDU',
        forecastIssuedAt: '2026-11-03T11:00:00Z',
        retrievedAt: '2026-11-03T12:00:00Z',
      },
    }),
  );
  await page.route('**/api/open-meteo/forecast**', (route) =>
    route.fulfill({ json: { models: {}, modelErrors: {} } }),
  );

  await page.goto('/forecasts/new');
  await page.getByLabel('Location').fill('Cary');
  await page.getByRole('button', { name: 'Find' }).click();
  await page.getByRole('button', { name: /Cary, North Carolina/i }).click();
  await page.getByLabel('Valid from').fill('2026-11-03T12:00');
  await page.getByLabel('High').fill('72');
  await page.getByLabel('Low').fill('55');
  await page.getByLabel('Probability of precipitation').fill('20');
  await page.getByLabel('Wind').fill('NW 8 mph');
  await page.getByLabel('Sky').fill('Partly cloudy');
  await page.getByLabel('Reasoning').fill('Initial reasoning.');

  await expect(page.getByText(/Saved · revision/i)).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('High')).toHaveValue('72');
  await expect(page.getByLabel('Reasoning')).toHaveValue('Initial reasoning.');

  await page.getByLabel('High').fill('75');
  await page.getByLabel('Reasoning').fill('Updated reasoning after reload.');
  await expect(page.getByText(/Saved · revision/i)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('High')).toHaveValue('75');
  await expect(page.getByLabel('Reasoning')).toHaveValue('Updated reasoning after reload.');

  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByText(/Share link copied/i)).toBeVisible();
  const shareUrl = await page.evaluate(() => (window as any).__copiedShareUrl as string);
  expect(shareUrl).toContain('/share?d=');

  await page.goto(shareUrl);
  await expect(page.getByText(/Unofficial forecast/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'NWS' })).toHaveAttribute(
    'href',
    'https://www.weather.gov/',
  );
  await expect(page.getByRole('link', { name: 'NHC' })).toHaveAttribute(
    'href',
    'https://www.nhc.noaa.gov/',
  );
  await expect(page.getByRole('heading', { name: 'Meteorological forecast' })).toBeVisible();
  await page.getByRole('button', { name: 'Plain language' }).click();
  await expect(page.getByRole('heading', { name: 'Plain language forecast' })).toBeVisible();
});
