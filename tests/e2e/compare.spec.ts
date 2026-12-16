import { test, expect } from '@playwright/test';

const NWS_POINT = {
  forecast: [],
  hourly: [
    {
      source: 'NWS',
      timestamp: '2026-11-03T12:00:00-05:00',
      retrievedAt: '2026-11-03T12:00:00Z',
      issuedAt: '2026-11-03T11:00:00Z',
      isDaytime: true,
      temperatureC: 20,
      precipitationProbabilityPercent: 20,
      windSpeedMps: 4,
    },
    {
      source: 'NWS',
      timestamp: '2026-11-03T13:00:00-05:00',
      retrievedAt: '2026-11-03T12:00:00Z',
      issuedAt: '2026-11-03T11:00:00Z',
      isDaytime: true,
      temperatureC: 22,
      precipitationProbabilityPercent: 20,
      windSpeedMps: 4,
    },
  ],
  timeZone: 'America/New_York',
  stationId: 'KBOS',
  forecastIssuedAt: '2026-11-03T11:00:00Z',
  retrievedAt: '2026-11-03T12:00:00Z',
};

const MODEL_HOURLY = [
  {
    source: 'Open-Meteo',
    timestamp: '2026-11-03T12:00',
    retrievedAt: '2026-11-03T12:05:00Z',
    runTime: null,
    temperatureC: 21,
    precipitationProbabilityPercent: 30,
    windSpeedMps: 6,
  },
  {
    source: 'Open-Meteo',
    timestamp: '2026-11-03T13:00',
    retrievedAt: '2026-11-03T12:05:00Z',
    runTime: null,
    temperatureC: 23,
    precipitationProbabilityPercent: 30,
    windSpeedMps: 6,
  },
];

const MODELS = {
  models: {
    gfs: {
      modelId: 'ncep_gfs_seamless',
      retrievedAt: '2026-11-03T12:05:00Z',
      runTime: null,
      hourly: MODEL_HOURLY,
    },
    hrrr: {
      modelId: 'ncep_hrrr_conus',
      retrievedAt: '2026-11-03T12:06:00Z',
      runTime: null,
      hourly: MODEL_HOURLY,
    },
    ecmwf: {
      modelId: 'ecmwf_ifs025',
      retrievedAt: '2026-11-03T12:07:00Z',
      runTime: null,
      hourly: MODEL_HOURLY,
    },
  },
  modelErrors: {},
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/nws/point?**', (route) => route.fulfill({ json: NWS_POINT }));
  await page.route('**/api/open-meteo/forecast**', (route) => route.fulfill({ json: MODELS }));
  await page.route('**/api/nws/alerts/point**', (route) =>
    route.fulfill({ json: { point: { latitude: 35.79, longitude: -78.78 }, alerts: [] } }),
  );
  await page.route('**/api/ai/forecast-insight', (route) =>
    route.fulfill({
      json: {
        summary: 'Models are closely aligned for temperature.',
        plainLanguage: 'Temperatures are similar across sources.',
        claims: [
          {
            id: 'claim-1',
            text: 'NWS and GFS are close.',
            evidenceIds: ['ev:NWS:temperature:2026-11-03T17:00:00.000Z'],
          },
        ],
        meta: { degraded: false, reason: null },
      },
    }),
  );
});

test('Use Case: renders the comparison chart with a measured width', async ({ page }) => {
  await page.goto('/compare');

  const svg = page.locator('svg[role="img"][aria-label="Temperature comparison"]');
  await expect(svg).toBeVisible();

  const wrapper = page.locator('.series-chart-responsive');
  const wrapperBox = await wrapper.boundingBox();
  const svgBox = await svg.boundingBox();
  expect(wrapperBox?.height ?? 0).toBeGreaterThan(100);
  expect(svgBox?.height ?? 0).toBeGreaterThan(100);

  const painted = await svg.evaluate((element) => ({
    paths: element.querySelectorAll('path').length,
    ticks: element.querySelectorAll('text').length,
  }));
  expect(painted.paths).toBeGreaterThan(0);
  expect(painted.ticks).toBeGreaterThan(0);

  const centreHitsSvg = await page.evaluate(() => {
    const element = document.querySelector('svg[role="img"]');
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return hit === element || element.contains(hit);
  });
  expect(centreHitsSvg).toBe(true);

  await expect(page.getByRole('heading', { name: 'AI insight' })).toBeVisible();
  await page.getByRole('button', { name: /NWS and GFS are close/i }).click();
  await expect(page.locator('[data-highlighted="true"]').first()).toBeVisible();
});
