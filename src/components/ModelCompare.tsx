'use client';

import { useEffect, useMemo, useState } from 'react';
import { buildEvidenceId } from '@/lib/ai/evidence-id';
import { buildEvidenceCatalog } from '@/lib/ai/normalize';
import { isAiInsightResponse, type AiInsightResponse } from '@/lib/ai/schema';
import { buildSeries, mapSeriesValues, type ChartSeries } from '@/lib/charts/series';
import { chartVariableList, chartVariables, type ChartVariableId } from '@/lib/charts/variables';
import { useModelComparison, type ComparisonSource } from '@/lib/hooks/use-model-comparison';
import { useSelectedLocation } from '@/lib/hooks/use-selected-location';
import { useUnitSystem } from '@/lib/hooks/use-unit-system';
import { formatDateTime } from '@/lib/time';
import type { UnitSystem } from '@/lib/units';
import SeriesChart from './SeriesChart';

export interface ModelCompareProps {
  /** Fixed chart width for tests; production measures the container. */
  width?: number;
}

function toChartSeries(
  sources: ComparisonSource[],
  variableId: ChartVariableId,
  unitSystem: UnitSystem,
): ChartSeries[] {
  const variable = chartVariables[variableId];
  const series = sources
    .filter((source) => source.status === 'success')
    .map((source) =>
      buildSeries({
        id: source.id,
        label: source.label,
        color: source.color,
        records: source.records,
        accessor: variable.accessor,
        runTime: source.runTime,
        retrievedAt: source.retrievedAt ?? undefined,
        note: source.note,
        evidenceIdFor: (_record, timestamp) =>
          buildEvidenceId({
            source: source.id as 'NWS' | 'GFS' | 'HRRR' | 'ECMWF',
            variable: variableId,
            timestamp: new Date(timestamp).toISOString(),
          }),
      }),
    );

  // Convert once so the plotted values and the axis labels agree.
  return mapSeriesValues(series, (value) => variable.toDisplay(value, unitSystem));
}

/** Compare screen: NWS plus the three Open-Meteo models on one timeline. */
export default function ModelCompare({ width }: ModelCompareProps) {
  const { location } = useSelectedLocation();
  const { unitSystem, toggleUnitSystem } = useUnitSystem();
  const { status, sources, timeZone, lastRetrievedAt, refresh } = useModelComparison({
    latitude: location.latitude,
    longitude: location.longitude,
  });
  const [variableId, setVariableId] = useState<ChartVariableId>('temperature');
  const [insight, setInsight] = useState<AiInsightResponse | null>(null);
  const [insightStatus, setInsightStatus] = useState<'idle' | 'loading' | 'ready'>('idle');
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);

  const variable = chartVariables[variableId];
  const canonicalSeries = useMemo(
    () => toChartSeries(sources, variableId, 'metric'),
    [sources, variableId],
  );
  const series = useMemo(
    () => mapSeriesValues(canonicalSeries, (value) => variable.toDisplay(value, unitSystem)),
    [canonicalSeries, unitSystem, variable],
  );
  const failed = sources.filter((source) => source.status === 'error');

  useEffect(() => {
    setSelectedClaimId(null);
    if (canonicalSeries.length === 0) {
      setInsight(null);
      setInsightStatus('idle');
      return;
    }
    const controller = new AbortController();
    const evidence = buildEvidenceCatalog(canonicalSeries, variableId);
    setInsightStatus('loading');
    void fetch('/api/ai/forecast-insight', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ locationLabel: location.label, variable: variableId, evidence }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload: unknown = await response.json();
        if (!response.ok || !isAiInsightResponse(payload)) {
          throw new Error('Invalid AI insight response');
        }
        return payload;
      })
      .then((payload) => {
        if (controller.signal.aborted) return;
        setInsight(payload);
        setInsightStatus('ready');
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setInsight({
          summary: 'AI insight is unavailable right now. The comparison chart is still available.',
          plainLanguage:
            'AI insight is unavailable right now. The comparison chart is still available.',
          claims: [],
          meta: { degraded: true, reason: 'provider_unavailable' },
        });
        setInsightStatus('ready');
      });
    return () => controller.abort();
  }, [canonicalSeries, location.label, variableId]);

  const selectedClaim = insight?.claims.find((claim) => claim.id === selectedClaimId) ?? null;
  const highlightedEvidenceIds = useMemo(
    () => new Set(selectedClaim?.evidenceIds ?? []),
    [selectedClaim],
  );

  return (
    <section aria-labelledby="compare-title" className="compare-screen">
      <header className="compare-header">
        <div>
          <h1 className="compare-title" id="compare-title">
            Model comparison
          </h1>
          <p className="compare-subtitle">
            {location.label}
            {lastRetrievedAt
              ? ` · Retrieved ${formatDateTime(lastRetrievedAt, timeZone ?? 'UTC')}`
              : ''}
          </p>
        </div>
        <div className="compare-controls">
          <button className="app-button" onClick={toggleUnitSystem} type="button">
            Units: {unitSystem === 'imperial' ? '°F / mph' : '°C / m/s'}
          </button>
          <button className="app-button" onClick={refresh} type="button">
            Refresh
          </button>
        </div>
      </header>

      <div aria-label="Variable" className="compare-tabs" role="tablist">
        {chartVariableList.map((candidate) => (
          <button
            aria-selected={candidate.id === variableId}
            className="compare-tab"
            key={candidate.id}
            onClick={() => setVariableId(candidate.id)}
            role="tab"
            type="button"
          >
            {candidate.label}
          </button>
        ))}
      </div>

      {status === 'loading' && (
        <p className="compare-status" role="status">
          Loading model comparison.
        </p>
      )}

      {status !== 'loading' && (
        <div className="compare-chart" role="tabpanel">
          <SeriesChart
            ariaLabel={`${variable.label} comparison`}
            emptyMessage="No comparison data available for this location."
            formatValue={(value) => variable.format(value, unitSystem)}
            highlightedEvidenceIds={highlightedEvidenceIds}
            series={series}
            timeZone={timeZone}
            unitLabel={variable.unitLabel(unitSystem)}
            width={width}
            yDomain={variable.yDomain}
          />
        </div>
      )}

      <section aria-labelledby="ai-insight-title" className="compare-ai-panel">
        <div className="compare-ai-panel-header">
          <h2 id="ai-insight-title">AI insight</h2>
          {insightStatus === 'loading' && <p role="status">Generating insight…</p>}
        </div>
        {insight?.meta.degraded && (
          <p className="compare-ai-fallback" role="status">
            {insight.meta.reason === 'rate_limit'
              ? 'AI insight is temporarily rate limited. Try again in a minute.'
              : insight.meta.reason === 'spend_cap'
                ? 'The daily AI budget was reached. Try again later.'
                : insight.summary}
          </p>
        )}
        {insight && (
          <>
            <p className="compare-ai-summary">{insight.summary}</p>
            <p className="compare-ai-plain">{insight.plainLanguage}</p>
            {insight.claims.length > 0 && (
              <div className="compare-ai-claims">
                <p className="compare-ai-claims-label">Claims (click to highlight evidence)</p>
                <ul className="compare-ai-claim-list">
                  {insight.claims.map((claim) => {
                    const selected = claim.id === selectedClaimId;
                    return (
                      <li key={claim.id}>
                        <button
                          aria-pressed={selected}
                          className={`compare-ai-claim${selected ? ' is-selected' : ''}`}
                          data-claim-id={claim.id}
                          onClick={() => setSelectedClaimId(selected ? null : claim.id)}
                          type="button"
                        >
                          {claim.text}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </>
        )}
      </section>

      {failed.length > 0 && (
        <ul aria-label="Unavailable sources" className="compare-unavailable">
          {failed.map((source) => (
            <li className="compare-unavailable-item" key={source.id} role="alert">
              <span
                aria-hidden="true"
                className="compare-unavailable-swatch"
                style={{ backgroundColor: source.color }}
              />
              <strong>{source.label}</strong>
              <span>{source.error}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
