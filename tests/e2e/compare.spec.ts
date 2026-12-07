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
});

test('Use Case: renders the comparison chart with a measured width', async ({ page }) => {
  await page.goto('/compare');

  const svg = page.locator('svg[role="img"][aria-label="Temperature comparison"]');
  await expect(svg).toBeVisible();

  // The responsive wrapper must have real height; visx's ParentSize collapses
  // to zero height in an auto-height container and clips the whole chart.
  const wrapper = page.locator('.series-chart-responsive');
  const wrapperBox = await wrapper.boundingBox();
  const svgBox = await svg.boundingBox();
  expect(wrapperBox?.height ?? 0).toBeGreaterThan(100);
  expect(svgBox?.height ?? 0).toBeGreaterThan(100);

  // Axes and at least one data line should be painted inside the SVG.
  const painted = await svg.evaluate((element) => ({
    paths: element.querySelectorAll('path').length,
    ticks: element.querySelectorAll('text').length,
  }));
  expect(painted.paths).toBeGreaterThan(0);
  expect(painted.ticks).toBeGreaterThan(0);

  // A clipped chart still has a layout box, so verify the plot is hit-testable.
  const centreHitsSvg = await page.evaluate(() => {
    const element = document.querySelector('svg[role="img"]');
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return hit === element || element.contains(hit);
  });
  expect(centreHitsSvg).toBe(true);
});
