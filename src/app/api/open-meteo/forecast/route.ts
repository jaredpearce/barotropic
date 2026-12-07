/**
 * Open-Meteo forecast route handler
 * GET /api/open-meteo/forecast?lat={latitude}&lon={longitude}&models={gfs,hrrr}
 *
 * Coordinates are optional for backwards compatibility; omitted coordinates
 * continue to use the default Cary, NC location.
 */

import { NextResponse } from 'next/server';
import { fetchFromOpenMeteo } from '@/lib/open-meteo/client';
import { upstreamErrorResponse } from '@/lib/api-errors';
import { OpenMeteoForecastSchema } from '@/lib/schemas';
import {
  buildOpenMeteoForecastQuery,
  normalizeOpenMeteoModels,
  OPEN_METEO_MODELS,
  type OpenMeteoModelName,
} from '@/lib/open-meteo/utils';
import { NormalizedWeatherRecordSchema } from '@/lib/schemas';
import { validateLatitudeLongitude } from '@/lib/nws/utils';

export const dynamic = 'force-dynamic';

const CARY_LOCATION = {
  latitude: 35.7915,
  longitude: -78.7811,
  city: 'Cary',
  state: 'NC',
};

const RADAR_WMS_URL = 'https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows';

/** Open-Meteo publishes `is_day` as 1 for daytime and 0 for night. */
function toIsDaytime(value: number | null | undefined): boolean | undefined {
  if (value === 1) return true;
  if (value === 0) return false;
  return undefined;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const modelParam = searchParams.get('models');
    const latitudeParam = searchParams.get('lat');
    const longitudeParam = searchParams.get('lon');
    const timezoneParam = searchParams.get('timezone');
    const timezone = timezoneParam === 'UTC' ? 'UTC' : 'auto';

    let models: OpenMeteoModelName[];
    try {
      models = normalizeOpenMeteoModels(modelParam);
    } catch (error) {
      return NextResponse.json(
        {
          error: 'Invalid model selection',
          details: error instanceof Error ? error.message : 'A valid Open-Meteo model is required',
          example: '/api/open-meteo/forecast?models=gfs,hrrr',
        },
        { status: 400 },
      );
    }

    let location: {
      latitude: number;
      longitude: number;
      city?: string;
      state?: string;
    } = CARY_LOCATION;
    if (latitudeParam !== null || longitudeParam !== null) {
      if (latitudeParam === null || longitudeParam === null) {
        return NextResponse.json(
          {
            error: 'Missing required parameters',
            details: 'Both lat and lon query parameters are required',
            example: '/api/open-meteo/forecast?lat=35.7915&lon=-78.7811',
          },
          { status: 400 },
        );
      }

      if (!latitudeParam.trim() || !longitudeParam.trim()) {
        return NextResponse.json(
          {
            error: 'Invalid coordinates',
            details: 'lat and lon must be valid numbers',
          },
          { status: 400 },
        );
      }

      try {
        const coordinates = validateLatitudeLongitude(latitudeParam, longitudeParam);
        location = coordinates;
      } catch (error) {
        return NextResponse.json(
          {
            error: 'Invalid coordinates',
            details: error instanceof Error ? error.message : 'Validation failed',
          },
          { status: 400 },
        );
      }
    }

    const forecastResults = await Promise.allSettled(
      models.map(async (modelName) => {
        const model = OPEN_METEO_MODELS[modelName];
        const endpoint = buildOpenMeteoForecastQuery(
          location.latitude,
          location.longitude,
          model.id,
          7,
          timezone,
        );
        const forecast = await fetchFromOpenMeteo(endpoint, OpenMeteoForecastSchema);
        const retrievedAt = new Date().toISOString();
        const hourly = (forecast.hourly?.time ?? []).map((timestamp, index) =>
          NormalizedWeatherRecordSchema.parse({
            source: 'Open-Meteo',
            model: model.name,
            modelId: model.id,
            timestamp,
            retrievedAt,
            runTime: null,
            temperatureC: forecast.hourly?.temperature_2m[index] ?? null,
            humidityPercent: forecast.hourly?.relative_humidity_2m[index] ?? null,
            precipitationMm: forecast.hourly?.precipitation[index] ?? null,
            precipitationProbabilityPercent:
              forecast.hourly?.precipitation_probability[index] ?? null,
            weatherCode: forecast.hourly?.weather_code[index] ?? null,
            windSpeedMps: forecast.hourly?.wind_speed_10m[index] ?? null,
            isDaytime: toIsDaytime(forecast.hourly?.is_day[index]),
          }),
        );
        const daily = (forecast.daily?.time ?? []).map((timestamp, index) =>
          NormalizedWeatherRecordSchema.parse({
            source: 'Open-Meteo',
            model: model.name,
            modelId: model.id,
            timestamp,
            retrievedAt,
            runTime: null,
            weatherCode: forecast.daily?.weather_code[index] ?? null,
            minimumTemperatureC: forecast.daily?.temperature_2m_min[index] ?? null,
            maximumTemperatureC: forecast.daily?.temperature_2m_max[index] ?? null,
          }),
        );

        return {
          modelName,
          modelId: model.id,
          name: model.name,
          hourly,
          daily,
          timezone: forecast.timezone ?? null,
          timezoneAbbreviation: forecast.timezone_abbreviation ?? null,
          utcOffsetSeconds: forecast.utc_offset_seconds ?? 0,
          retrievedAt,
          runTime: null,
        };
      }),
    );

    const modelResults: Record<string, unknown> = {};
    const modelErrors: Record<string, string> = {};
    forecastResults.forEach((result, index) => {
      const modelName = models[index];
      if (result.status === 'fulfilled') {
        const { modelName: _ignored, ...forecast } = result.value;
        modelResults[modelName] = forecast;
      } else {
        modelErrors[modelName] =
          result.reason instanceof Error ? result.reason.message : 'Request failed';
      }
    });

    return NextResponse.json({
      location: {
        ...location,
      },
      requestedModels: models,
      models: modelResults,
      modelErrors,
      radar: {
        source: 'NOAA/NCEP MRMS Base Reflectivity',
        attribution: 'NOAA/NCEP Multi-Radar Multi-Sensor (MRMS)',
        attributionUrl: 'https://opengeo.ncep.noaa.gov/geoserver/',
        capabilitiesUrl: `${RADAR_WMS_URL}?service=WMS&request=GetCapabilities`,
        tileUrlTemplate:
          `${RADAR_WMS_URL}?service=WMS&version=1.1.1&request=GetMap` +
          '&layers=conus_bref_qcd&styles=&format=image/png&transparent=true' +
          '&srs=EPSG:3857&width=256&height=256&bbox={bbox-epsg-3857}',
      },
    });
  } catch (error) {
    const upstreamResponse = upstreamErrorResponse(error);
    if (upstreamResponse) {
      return upstreamResponse;
    }

    console.error('Unexpected error in /api/open-meteo/forecast:', error);
    return NextResponse.json(
      { error: 'Failed to fetch Open-Meteo forecast data' },
      { status: 500 },
    );
  }
}
