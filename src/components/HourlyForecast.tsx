'use client';

import { useId } from 'react';
import { formatTemperatureDegrees, formatWindSpeed } from '@/lib/conditions/format';
import { useUnitSystem } from '@/lib/hooks/use-unit-system';
import { formatHourLabel, selectUpcomingHours } from '@/lib/forecast/hourly';
import { conditionFromWeatherCode } from '@/lib/forecast/weather-code';
import { useHourlyForecast } from '@/lib/hooks/use-hourly-forecast';
import { formatDateTime } from '@/lib/time';
import { mmToInches } from '@/lib/units';
import HourlyRow from './HourlyRow';

interface HourlyForecastProps {
  latitude: number;
  longitude: number;
  /** Reference time for the visible window. Defaults to render time. */
  now?: Date;
}

export function HourlyForecast({ latitude, longitude, now }: HourlyForecastProps) {
  const { unitSystem } = useUnitSystem();
  const headingId = useId();
  const guidanceHeadingId = useId();
  const { hours, modelGuidance, utcOffsetSeconds, status, error, refresh } = useHourlyForecast({
    latitude,
    longitude,
  });
  const isLoading = status === 'idle' || status === 'loading';
  const referenceTime = now ?? new Date();
  const visibleHours = selectUpcomingHours(hours, referenceTime, utcOffsetSeconds);

  return (
    <>
      <section aria-labelledby={headingId} className="app-section">
        <h2 className="app-section-title" id={headingId}>
          Hourly forecast · 24h local
        </h2>
        {isLoading ? (
          <p className="current-conditions-message" role="status">
            Loading hourly forecast…
          </p>
        ) : null}
        {status === 'error' ? (
          <div className="current-conditions-error" role="alert">
            <p>{error ?? 'Unable to load the hourly forecast for this location.'}</p>
            <button className="current-conditions-retry" onClick={refresh} type="button">
              Try again
            </button>
          </div>
        ) : null}
        {status === 'success' && visibleHours.length === 0 ? (
          <p className="current-conditions-message">
            No hourly forecast available for this location.
          </p>
        ) : null}
        {visibleHours.length > 0 ? (
          <>
            <div className="app-forecast-grid">
              <div className="app-forecast-header">
                <span>Time</span>
                <span />
                <span>{unitSystem === 'imperial' ? '°F' : '°C'}</span>
                <span>PoP</span>
                <span>Wind</span>
              </div>
            </div>
            <div role="list">
              {visibleHours.map((hour) => {
                return (
                  <HourlyRow
                    condition={conditionFromWeatherCode(hour.weatherCode)}
                    isNight={hour.isDaytime === false}
                    key={hour.timestamp}
                    precipitation={
                      hour.precipitationProbabilityPercent == null
                        ? '—'
                        : `${Math.round(hour.precipitationProbabilityPercent)}%`
                    }
                    temperature={formatTemperatureDegrees(hour.temperatureC, unitSystem)}
                    timeLabel={formatHourLabel(hour.timestamp)}
                    wind={formatWindSpeed(hour.windSpeedMps, unitSystem)}
                  />
                );
              })}
            </div>
          </>
        ) : null}
      </section>

      <section aria-labelledby={guidanceHeadingId} className="app-section">
        <h2 className="app-section-title" id={guidanceHeadingId}>
          Model guidance summary
        </h2>
        {isLoading ? (
          <p className="current-conditions-message">Loading model guidance…</p>
        ) : (
          <ul aria-label="Model guidance" className="model-guidance-list">
            <li aria-hidden="true" className="model-guidance-row model-guidance-header">
              <span>Model</span>
              <span>Fetched</span>
              <span>24h QPF</span>
              <span>Peak PoP</span>
            </li>
            {modelGuidance.map((model) => {
              const upcoming = selectUpcomingHours(
                model.hours,
                referenceTime,
                model.utcOffsetSeconds,
              );
              const precipitationValues = upcoming.map((hour) => hour.precipitationMm);
              const qpf =
                upcoming.length === 24 &&
                precipitationValues.every(
                  (amount): amount is number =>
                    typeof amount === 'number' && Number.isFinite(amount),
                )
                  ? precipitationValues.reduce((total, amount) => total + amount, 0)
                  : null;
              const probabilities = upcoming
                .map((hour) => hour.precipitationProbabilityPercent)
                .filter((value): value is number => typeof value === 'number');
              const peakProbability = probabilities.length > 0 ? Math.max(...probabilities) : null;
              const qpfLabel =
                qpf === null
                  ? '—'
                  : unitSystem === 'imperial'
                    ? `${mmToInches(qpf).toFixed(2)} in`
                    : `${qpf.toFixed(1)} mm`;
              const fetchedLabel = model.retrievedAt
                ? formatDateTime(model.retrievedAt, model.timezone ?? 'UTC', {
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZoneName: 'short',
                  })
                : '—';

              return (
                <li
                  aria-label={`${model.label} model guidance`}
                  className="model-guidance-row"
                  key={model.id}
                >
                  <strong>{model.label}</strong>
                  {model.error ? (
                    <span className="model-guidance-unavailable">Unavailable</span>
                  ) : (
                    <>
                      <time
                        aria-label={`Fetched ${fetchedLabel}`}
                        className="model-guidance-fetched"
                        dateTime={model.retrievedAt ?? undefined}
                      >
                        {fetchedLabel}
                      </time>
                      <span>{qpfLabel}</span>
                      <span>
                        {peakProbability === null ? '—' : `${Math.round(peakProbability)}%`}
                      </span>
                    </>
                  )}
                  {model.error ? <span className="model-guidance-error">{model.error}</span> : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

export default HourlyForecast;
