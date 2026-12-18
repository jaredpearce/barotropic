/** Canonical evidence IDs shared by AI insight payloads and chart highlighting. */

export const AI_VARIABLE_IDS = ['temperature', 'precipitation', 'wind'] as const;
export type AiVariableId = (typeof AI_VARIABLE_IDS)[number];

export const AI_SOURCE_IDS = ['NWS', 'GFS', 'HRRR', 'ECMWF'] as const;
export type AiSourceId = (typeof AI_SOURCE_IDS)[number];

export interface EvidenceRef {
  source: AiSourceId;
  variable: AiVariableId;
  timestamp: string; // ISO UTC
}

const PREFIX = 'ev';

export function evidenceTimestamp(timestamp: number | string): string {
  const date = typeof timestamp === 'number' ? new Date(timestamp) : new Date(timestamp);
  const ms = date.getTime();
  if (!Number.isFinite(ms)) throw new Error('Invalid evidence timestamp');
  return date.toISOString();
}

export function buildEvidenceId(ref: EvidenceRef): string {
  return [PREFIX, ref.source, ref.variable, evidenceTimestamp(ref.timestamp)].join(':');
}

export function parseEvidenceId(id: string): EvidenceRef | null {
  if (!id.startsWith(`${PREFIX}:`)) return null;
  const parts = id.split(':');
  // ev:SOURCE:variable:ISO... (ISO contains colons)
  if (parts.length < 5) return null;
  const source = parts[1] as AiSourceId;
  const variable = parts[2] as AiVariableId;
  const timestamp = parts.slice(3).join(':');
  if (!AI_SOURCE_IDS.includes(source)) return null;
  if (!AI_VARIABLE_IDS.includes(variable)) return null;
  const ms = Date.parse(timestamp);
  if (!Number.isFinite(ms)) return null;
  return { source, variable, timestamp: new Date(ms).toISOString() };
}

export function isEvidenceId(id: string): boolean {
  return parseEvidenceId(id) !== null;
}
