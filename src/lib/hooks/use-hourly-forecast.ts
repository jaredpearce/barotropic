'use client';

import { useCallback, useEffect, useState } from 'react';
import type { NormalizedWeatherRecord } from '@/lib/schemas/normalized';

export type HourlyForecastStatus = 'idle' | 'loading' | 'success' | 'error';

export interface UseHourlyForecastOptions {
  latitude: number;
  longitude: number;
}

export interface UseHourlyForecastResult {
  hours: NormalizedWeatherRecord[];
  modelGuidance: ModelGuidanceForecast[];
  /** Offset applied by the provider for the selected location's local time. */
  utcOffsetSeconds: number;
  status: HourlyForecastStatus;
  error: string | null;
  refresh: () => void;
}

export interface ModelGuidanceForecast {
  id: 'gfs' | 'hrrr';
  label: 'GFS' | 'HRRR';
  hours: NormalizedWeatherRecord[];
  retrievedAt: string | null;
  timezone: string | null;
  utcOffsetSeconds: number;
  error: string | null;
}

interface HourlyForecastResponse {
  models?: {
    gfs?: ModelForecastResponse;
    hrrr?: ModelForecastResponse;
  };
  modelErrors?: Record<string, string>;
}

interface ModelForecastResponse {
  hourly?: NormalizedWeatherRecord[];
  retrievedAt?: string;
  timezone?: string | null;
  utcOffsetSeconds?: number;
}

const MODEL_NAMES = ['gfs', 'hrrr'] as const;
const MODEL_LABELS = { gfs: 'GFS', hrrr: 'HRRR' } as const;

function errorModelGuidance(message: string): ModelGuidanceForecast[] {
  return MODEL_NAMES.map((id) => ({
    id,
    label: MODEL_LABELS[id],
    hours: [],
    retrievedAt: null,
    timezone: null,
    utcOffsetSeconds: 0,
    error: message,
  }));
}

const LOAD_ERROR = 'Unable to load the hourly forecast for this location.';

export function useHourlyForecast({
  latitude,
  longitude,
}: UseHourlyForecastOptions): UseHourlyForecastResult {
  const [hours, setHours] = useState<NormalizedWeatherRecord[]>([]);
  const [modelGuidance, setModelGuidance] = useState<ModelGuidanceForecast[]>([]);
  const [utcOffsetSeconds, setUtcOffsetSeconds] = useState(0);
  const [status, setStatus] = useState<HourlyForecastStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState(0);

  const refresh = useCallback(() => {
    setRequestId((current) => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    setStatus('loading');
    setError(null);
    setHours([]);
    setModelGuidance([]);
    setUtcOffsetSeconds(0);

    async function loadForecast() {
      try {
        const url = new URL('/api/open-meteo/forecast', window.location.origin);
        url.searchParams.set('lat', String(latitude));
        url.searchParams.set('lon', String(longitude));
        url.searchParams.set('models', MODEL_NAMES.join(','));

        const response = await fetch(url, {
          cache: 'no-store',
          signal: controller.signal,
        });

        if (!response.ok) throw new Error(LOAD_ERROR);

        const payload = (await response.json()) as HourlyForecastResponse;
        if (cancelled) return;

        const gfs = payload.models?.gfs;
        setHours(Array.isArray(gfs?.hourly) ? gfs.hourly : []);
        setUtcOffsetSeconds(gfs?.utcOffsetSeconds ?? 0);
        setModelGuidance(
          MODEL_NAMES.map((id) => {
            const model = payload.models?.[id];
            return {
              id,
              label: MODEL_LABELS[id],
              hours: Array.isArray(model?.hourly) ? model.hourly : [],
              retrievedAt: model?.retrievedAt ?? null,
              timezone: model?.timezone ?? null,
              utcOffsetSeconds: model?.utcOffsetSeconds ?? 0,
              error: model ? null : (payload.modelErrors?.[id] ?? 'Model guidance unavailable.'),
            };
          }),
        );
        setStatus('success');
      } catch (caught) {
        if (cancelled || (caught instanceof Error && caught.name === 'AbortError')) {
          return;
        }

        setError(caught instanceof Error ? caught.message : LOAD_ERROR);
        setModelGuidance(errorModelGuidance(LOAD_ERROR));
        setStatus('error');
      }
    }

    void loadForecast();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [latitude, longitude, requestId]);

  return { hours, modelGuidance, utcOffsetSeconds, status, error, refresh };
}
