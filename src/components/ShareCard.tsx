'use client';

import { useMemo, useState } from 'react';
import {
  formatShareIssuedAt,
  formatShareValidTime,
  type ShareForecastPayload,
  type ShareMode,
} from '@/lib/forecast-share/codec';
import {
  formatMeteorologicalRows,
  formatPlainLanguageForecast,
} from '@/lib/forecast-share/plain-language';

interface ShareCardProps {
  payload: ShareForecastPayload;
}

const NWS_URL = 'https://www.weather.gov/';
const NHC_URL = 'https://www.nhc.noaa.gov/';

export function ShareCard({ payload }: ShareCardProps) {
  const [mode, setMode] = useState<ShareMode>(payload.mode === 'plain' ? 'plain' : 'met');
  const rows = useMemo(() => formatMeteorologicalRows(payload), [payload]);
  const plainLines = useMemo(() => formatPlainLanguageForecast(payload), [payload]);

  return (
    <main className="share-page">
      <article className="share-card" aria-label="Shared forecast">
        <div
          className="share-unofficial-banner"
          role="note"
          aria-label="Unofficial forecast notice"
        >
          <p className="share-unofficial-label">
            <span className="share-unofficial-pill">Unofficial</span>
            Unofficial forecast — not an official NWS or NHC product.
          </p>
          <p className="share-unofficial-links">
            Official sources:{' '}
            <a href={NWS_URL} target="_blank" rel="noopener noreferrer">
              NWS
            </a>
            <span aria-hidden="true"> · </span>
            <a href={NHC_URL} target="_blank" rel="noopener noreferrer">
              NHC
            </a>
          </p>
        </div>

        <header className="share-header">
          <p className="share-eyebrow">Shared forecast</p>
          <h1 className="share-title">{payload.locationName || 'Forecast'}</h1>
          <dl className="share-meta">
            <div>
              <dt>Valid</dt>
              <dd>{formatShareValidTime(payload.validStart)}</dd>
            </div>
            <div>
              <dt>Issued</dt>
              <dd>{formatShareIssuedAt(payload.issuedAt)}</dd>
            </div>
            {payload.revisionNumber ? (
              <div>
                <dt>Revision</dt>
                <dd>{payload.revisionNumber}</dd>
              </div>
            ) : null}
          </dl>
        </header>

        <div className="share-mode-toggle" aria-label="Forecast view mode">
          <span className="share-mode-label">View</span>
          <div className="share-mode-buttons" role="group" aria-label="Display mode">
            <button
              type="button"
              className={mode === 'met' ? 'is-active' : undefined}
              aria-pressed={mode === 'met'}
              onClick={() => setMode('met')}
            >
              Meteorological
            </button>
            <button
              type="button"
              className={mode === 'plain' ? 'is-active' : undefined}
              aria-pressed={mode === 'plain'}
              onClick={() => setMode('plain')}
            >
              Plain language
            </button>
          </div>
        </div>

        {mode === 'met' ? (
          <section aria-label="Meteorological forecast" className="share-section">
            <h2>Meteorological forecast</h2>
            <dl className="share-values">
              {rows.map((row) => (
                <div key={row.label} className="share-value-row">
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : (
          <section aria-label="Plain language forecast" className="share-section">
            <h2>Plain language forecast</h2>
            <ul className="share-plain-list">
              {plainLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Reasoning" className="share-section">
          <h2>Reasoning</h2>
          <p className="share-reasoning">
            {payload.reasoning.trim() ? payload.reasoning : 'No reasoning provided.'}
          </p>
        </section>

        <footer className="share-footer">
          <p>
            Shared from Barotropic. This forecast was reconstructed from link data; no account or
            database was used.
          </p>
        </footer>
      </article>
    </main>
  );
}

export default ShareCard;
