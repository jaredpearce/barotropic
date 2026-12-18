import { buildEvidenceId, parseEvidenceId } from './evidence-id';
import {
  aiInsightResponseSchema,
  type AiInsightRequest,
  type AiInsightResponse,
  type EvidenceCatalogItem,
} from './schema';

function formatValue(variable: AiInsightRequest['variable'], value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'no data';
  if (variable === 'temperature') return `${value.toFixed(1)}°C`;
  if (variable === 'wind') return `${value.toFixed(1)} m/s`;
  return `${Math.round(value)}%`;
}

function sourceValues(items: EvidenceCatalogItem[]) {
  const bySource = new Map<string, EvidenceCatalogItem[]>();
  for (const item of items) {
    const arr = bySource.get(item.source) ?? [];
    arr.push(item);
    bySource.set(item.source, arr);
  }
  return bySource;
}

function pickRepresentative(items: EvidenceCatalogItem[]): EvidenceCatalogItem | undefined {
  const valid = items.filter((i) => i.value !== null);
  if (valid.length === 0) return items[0];
  return valid[Math.floor(valid.length / 2)];
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function generateDeterministicInsight(request: AiInsightRequest): AiInsightResponse {
  const items = request.evidence.filter((item) => item.variable === request.variable);
  const valid = items.filter(
    (item): item is EvidenceCatalogItem & { value: number } => typeof item.value === 'number',
  );
  const bySource = sourceValues(items);
  const values = valid.map((i) => i.value);
  const avg = mean(values);
  const min = values.length ? Math.min(...values) : null;
  const max = values.length ? Math.max(...values) : null;

  const variableLabel =
    request.variable === 'temperature'
      ? 'temperature'
      : request.variable === 'wind'
        ? 'wind'
        : 'precipitation probability';

  const summary =
    valid.length === 0
      ? `No ${variableLabel} evidence is available for ${request.locationLabel}.`
      : `${variableLabel[0].toUpperCase()}${variableLabel.slice(1)} comparison for ${request.locationLabel}: ${bySource.size} source(s), ${valid.length} data point(s), range ${formatValue(request.variable, min)} to ${formatValue(request.variable, max)}${avg === null ? '' : `, average ${formatValue(request.variable, avg)}`}.`;

  const plainLanguage =
    valid.length === 0
      ? `I could not find usable ${variableLabel} data for this location. Try refreshing the comparison or choosing another location.`
      : `For ${request.locationLabel}, the available model and forecast sources show ${variableLabel} values between ${formatValue(request.variable, min)} and ${formatValue(request.variable, max)}. ${max !== null && min !== null && max - min >= (request.variable === 'precipitation' ? 30 : request.variable === 'wind' ? 5 : 5) ? 'There is meaningful spread between sources, so check the highlighted points before deciding.' : 'Sources are fairly close together in this sample.'}`;

  const claims: AiInsightResponse['claims'] = [];
  let claimIndex = 1;
  for (const [source, sourceItems] of bySource) {
    const representative = pickRepresentative(sourceItems);
    if (!representative) continue;
    const evidenceIds = [representative.id].filter((id) => parseEvidenceId(id));
    if (evidenceIds.length === 0) continue;
    const sourceValid = sourceItems.filter(
      (i): i is EvidenceCatalogItem & { value: number } => typeof i.value === 'number',
    );
    const sourceAvg = mean(sourceValid.map((i) => i.value));
    claims.push({
      id: `claim-${claimIndex++}`,
      text: `${source} shows ${variableLabel} ${sourceAvg === null ? 'with no usable value' : `around ${formatValue(request.variable, sourceAvg)}`} (example point: ${formatValue(request.variable, representative.value)} at ${representative.timestamp}).`,
      evidenceIds,
    });
  }

  if (valid.length > 0) {
    const maxPoint = valid.reduce((a, b) => (b.value > a.value ? b : a));
    const minPoint = valid.reduce((a, b) => (b.value < a.value ? b : a));
    const maxId =
      maxPoint.id ||
      buildEvidenceId({
        source: maxPoint.source,
        variable: request.variable,
        timestamp: maxPoint.timestamp,
      });
    const minId =
      minPoint.id ||
      buildEvidenceId({
        source: minPoint.source,
        variable: request.variable,
        timestamp: minPoint.timestamp,
      });
    const spreadIds = [...new Set([minId, maxId])].filter((id) => parseEvidenceId(id));
    if (spreadIds.length > 0) {
      claims.push({
        id: `claim-${claimIndex++}`,
        text: `The displayed range runs from ${formatValue(request.variable, min)} (${minPoint.source}) to ${formatValue(request.variable, max)} (${maxPoint.source}).`,
        evidenceIds: spreadIds,
      });
    }
  }

  const response: AiInsightResponse = {
    summary,
    plainLanguage,
    claims: claims.slice(0, 8),
    meta: { degraded: false, reason: null },
  };

  return aiInsightResponseSchema.parse(response);
}

export function degradedInsight(reason: AiInsightResponse['meta']['reason']): AiInsightResponse {
  const message =
    reason === 'rate_limit'
      ? 'AI insight is temporarily rate limited. The comparison chart is still available.'
      : reason === 'spend_cap'
        ? 'The daily AI budget was reached. The comparison chart is still available.'
        : 'AI insight is unavailable right now. The comparison chart is still available.';
  return aiInsightResponseSchema.parse({
    summary: message,
    plainLanguage: message,
    claims: [],
    meta: { degraded: true, reason },
  });
}
