import type {
  ForecastRevision,
  ForecastSnapshot,
  ForecastValues,
} from '@/lib/forecast-workspace/db';
import { forecastFieldKeys } from '@/lib/forecast-workspace/db';
import { forecastFieldByKey } from '@/lib/forecast-workspace/fields';

export const SHARE_SCHEMA_VERSION = 1;
export const SHARE_PARAM = 'd';
export const MAX_SHARE_PARAM_LENGTH = 8000;
export const WARN_SHARE_PARAM_LENGTH = 1800;

export type ShareMode = 'met' | 'plain';

export interface ShareForecastPayload {
  v: typeof SHARE_SCHEMA_VERSION;
  locationName: string;
  latitude?: number;
  longitude?: number;
  validStart: string;
  values: ForecastValues;
  reasoning: string;
  issuedAt: string;
  revisionNumber?: number;
  mode?: ShareMode;
}

interface ShareWirePayload {
  v: number;
  ln: string;
  la?: number;
  lo?: number;
  vs: string;
  va: ForecastValues;
  rs: string;
  ia: string;
  rn?: number;
  md?: ShareMode;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asTrimmedString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function asIsoString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function asLocalDateTimeString(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  const time = Date.parse(trimmed);
  if (!Number.isFinite(time)) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) return trimmed;
  return new Date(time).toISOString();
}

function normalizeValues(value: unknown): ForecastValues | null {
  if (!isRecord(value)) return null;
  const values = {} as ForecastValues;
  for (const key of forecastFieldKeys) {
    const raw = value[key];
    if (raw === undefined) {
      values[key] = '';
      continue;
    }
    if (typeof raw !== 'string') return null;
    values[key] = raw;
  }
  return values;
}

function toWire(payload: ShareForecastPayload): ShareWirePayload {
  const wire: ShareWirePayload = {
    v: SHARE_SCHEMA_VERSION,
    ln: payload.locationName,
    vs: payload.validStart,
    va: payload.values,
    rs: payload.reasoning,
    ia: payload.issuedAt,
  };
  if (payload.latitude !== undefined) wire.la = payload.latitude;
  if (payload.longitude !== undefined) wire.lo = payload.longitude;
  if (payload.revisionNumber !== undefined) wire.rn = payload.revisionNumber;
  if (payload.mode !== undefined) wire.md = payload.mode;
  return wire;
}

function fromWire(value: unknown): ShareForecastPayload | null {
  if (!isRecord(value)) return null;
  if (value.v !== SHARE_SCHEMA_VERSION) return null;

  const locationName = asTrimmedString(value.ln);
  const validStart = asLocalDateTimeString(value.vs);
  const values = normalizeValues(value.va);
  const reasoning = asTrimmedString(value.rs);
  const issuedAt = asIsoString(value.ia);
  if (locationName === null || !validStart || !values || reasoning === null || !issuedAt) {
    return null;
  }

  const latitude = asFiniteNumber(value.la);
  const longitude = asFiniteNumber(value.lo);
  const revisionNumber =
    typeof value.rn === 'number' && Number.isInteger(value.rn) && value.rn > 0
      ? value.rn
      : undefined;
  const mode = value.md === 'met' || value.md === 'plain' ? value.md : undefined;

  return {
    v: SHARE_SCHEMA_VERSION,
    locationName,
    ...(latitude !== undefined ? { latitude } : {}),
    ...(longitude !== undefined ? { longitude } : {}),
    validStart,
    values,
    reasoning,
    issuedAt,
    ...(revisionNumber !== undefined ? { revisionNumber } : {}),
    ...(mode ? { mode } : {}),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  if (typeof btoa !== 'function') {
    throw new Error('Base64 encoding unavailable');
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof atob !== 'function') {
    throw new Error('Base64 decoding unavailable');
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodeBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(input: string): Uint8Array | null {
  try {
    const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return base64ToBytes(padded);
  } catch {
    return null;
  }
}

export function encodeSharePayload(payload: ShareForecastPayload): string {
  const json = JSON.stringify(toWire(payload));
  return encodeBase64Url(new TextEncoder().encode(json));
}

export function decodeSharePayload(param: string | null | undefined): ShareForecastPayload | null {
  if (!param || param.length > MAX_SHARE_PARAM_LENGTH) return null;
  const bytes = decodeBase64Url(param);
  if (!bytes) return null;
  try {
    const json = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(json);
    return fromWire(parsed);
  } catch {
    return null;
  }
}

export function buildSharePath(payload: ShareForecastPayload): string {
  const encoded = encodeSharePayload(payload);
  const params = new URLSearchParams({ [SHARE_PARAM]: encoded });
  return `/share?${params.toString()}`;
}

export function buildShareUrl(origin: string, payload: ShareForecastPayload): string {
  return new URL(buildSharePath(payload), origin).toString();
}

export function sharePayloadFromSnapshot(
  snapshot: ForecastSnapshot,
  mode: ShareMode = 'met',
): ShareForecastPayload {
  return sharePayloadFromParts({
    locationName: snapshot.forecast.locationName,
    latitude: snapshot.location?.latitude,
    longitude: snapshot.location?.longitude,
    validStart: snapshot.forecast.validStart,
    values: snapshot.revision.values,
    reasoning: snapshot.revision.reasoning,
    issuedAt: snapshot.revision.createdAt.toISOString(),
    revisionNumber: snapshot.revision.revisionNumber,
    mode,
  });
}

export function sharePayloadFromDraft(input: {
  locationName: string;
  latitude?: number;
  longitude?: number;
  validStart: string;
  values: ForecastValues;
  reasoning: string;
  issuedAt?: string;
  revisionNumber?: number;
  mode?: ShareMode;
}): ShareForecastPayload {
  return sharePayloadFromParts({
    ...input,
    issuedAt: input.issuedAt ?? new Date().toISOString(),
  });
}

function sharePayloadFromParts(input: {
  locationName: string;
  latitude?: number;
  longitude?: number;
  validStart: string;
  values: ForecastValues;
  reasoning: string;
  issuedAt: string;
  revisionNumber?: number;
  mode?: ShareMode;
}): ShareForecastPayload {
  const issuedAt = asIsoString(input.issuedAt) ?? new Date().toISOString();
  const validStart = asLocalDateTimeString(input.validStart) ?? input.validStart;
  return {
    v: SHARE_SCHEMA_VERSION,
    locationName: input.locationName,
    ...(typeof input.latitude === 'number' && Number.isFinite(input.latitude)
      ? { latitude: input.latitude }
      : {}),
    ...(typeof input.longitude === 'number' && Number.isFinite(input.longitude)
      ? { longitude: input.longitude }
      : {}),
    validStart,
    values: { ...input.values },
    reasoning: input.reasoning,
    issuedAt,
    ...(typeof input.revisionNumber === 'number' ? { revisionNumber: input.revisionNumber } : {}),
    ...(input.mode ? { mode: input.mode } : {}),
  };
}

export function getShareParam(
  searchParams: { get(name: string): string | null } | URLSearchParams,
): string | null {
  return searchParams.get(SHARE_PARAM);
}

export function formatShareValidTime(validStart: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(validStart);
  if (match) {
    const [, year, month, day, hour, minute] = match;
    return `${year}-${month}-${day} ${hour}:${minute} (local)`;
  }
  const date = new Date(validStart);
  if (Number.isNaN(date.getTime())) return validStart;
  return date.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export function formatShareIssuedAt(issuedAt: string): string {
  const date = new Date(issuedAt);
  if (Number.isNaN(date.getTime())) return issuedAt;
  return date.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export function formatShareValueWithUnit(key: 'high' | 'low' | 'pop', value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'not specified';
  const unit = forecastFieldByKey[key].unit;
  if (!unit) return trimmed;
  if (trimmed.includes(unit) || trimmed.includes('°') || trimmed.includes('%')) return trimmed;
  return `${trimmed}${unit}`;
}

export function summarizeSharePayload(payload: ShareForecastPayload): string {
  const parts: string[] = [];
  if (payload.values.high.trim())
    parts.push(`High ${formatShareValueWithUnit('high', payload.values.high)}`);
  if (payload.values.low.trim())
    parts.push(`Low ${formatShareValueWithUnit('low', payload.values.low)}`);
  if (payload.values.pop.trim())
    parts.push(`PoP ${formatShareValueWithUnit('pop', payload.values.pop)}`);
  if (payload.values.sky.trim()) parts.push(payload.values.sky.trim());
  return parts.length > 0 ? parts.join(' · ') : 'Shared forecast';
}

export function isSharePayloadTooLarge(payload: ShareForecastPayload): {
  encodedLength: number;
  tooLarge: boolean;
  warning: boolean;
} {
  const encodedLength = encodeSharePayload(payload).length;
  return {
    encodedLength,
    tooLarge: encodedLength > MAX_SHARE_PARAM_LENGTH,
    warning: encodedLength > WARN_SHARE_PARAM_LENGTH,
  };
}

export type { ForecastSnapshot, ForecastRevision };
