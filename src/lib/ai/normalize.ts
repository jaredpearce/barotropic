import { buildEvidenceId } from './evidence-id';
import type { EvidenceCatalogItem } from './schema';
import type { ChartSeries } from '@/lib/charts/series';
import type { AiSourceId, AiVariableId } from './evidence-id';

const SOURCE_IDS = new Set(['NWS', 'GFS', 'HRRR', 'ECMWF']);

export function isAiSourceId(value: string): value is AiSourceId {
  return SOURCE_IDS.has(value);
}

export function buildEvidenceCatalog(
  series: ChartSeries[],
  variable: AiVariableId,
): EvidenceCatalogItem[] {
  const items: EvidenceCatalogItem[] = [];
  for (const item of series) {
    if (!isAiSourceId(item.id)) continue;
    for (const point of item.points) {
      const id =
        point.evidenceId ??
        buildEvidenceId({
          source: item.id,
          variable,
          timestamp: new Date(point.timestamp).toISOString(),
        });
      items.push({
        id,
        source: item.id,
        variable,
        timestamp: new Date(point.timestamp).toISOString(),
        value: point.value,
        runTime: item.runTime ?? null,
        retrievedAt: item.retrievedAt ?? null,
        label: item.label,
      });
    }
  }
  return items;
}

export function knownEvidenceIds(items: EvidenceCatalogItem[]): Set<string> {
  return new Set(items.map((item) => item.id));
}
