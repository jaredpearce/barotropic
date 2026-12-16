import type { ShareForecastPayload } from './codec';
import { formatShareValueWithUnit } from './codec';

export type ShareViewMode = 'met' | 'plain';

function valueOrMissing(value: string): string {
  const trimmed = value.trim();
  return trimmed ? trimmed : 'not specified';
}

export function formatPlainLanguageForecast(payload: ShareForecastPayload): string[] {
  const { values } = payload;
  const lines: string[] = [];

  const tempParts: string[] = [];
  if (values.high.trim())
    tempParts.push(`high near ${formatShareValueWithUnit('high', values.high)}`);
  if (values.low.trim())
    tempParts.push(`low around ${formatShareValueWithUnit('low', values.low)}`);
  if (tempParts.length > 0) {
    lines.push(`Temperatures: ${tempParts.join(', ')}.`);
  } else {
    lines.push('Temperatures: not specified.');
  }

  if (values.pop.trim()) {
    lines.push(`Precipitation chance: ${formatShareValueWithUnit('pop', values.pop)}.`);
  } else {
    lines.push('Precipitation chance: not specified.');
  }

  if (values.wind.trim()) {
    lines.push(`Wind: ${values.wind.trim()}.`);
  } else {
    lines.push('Wind: not specified.');
  }

  if (values.sky.trim()) {
    lines.push(`Sky: ${values.sky.trim()}.`);
  } else {
    lines.push('Sky: not specified.');
  }

  if (values.hazards.trim()) {
    lines.push(`Hazards: ${values.hazards.trim()}.`);
  } else {
    lines.push('Hazards: none specified.');
  }

  return lines;
}

export function formatMeteorologicalRows(
  payload: ShareForecastPayload,
): Array<{ label: string; value: string }> {
  return [
    { label: 'High', value: formatShareValueWithUnit('high', payload.values.high) },
    { label: 'Low', value: formatShareValueWithUnit('low', payload.values.low) },
    {
      label: 'Probability of precipitation',
      value: formatShareValueWithUnit('pop', payload.values.pop),
    },
    { label: 'Wind', value: valueOrMissing(payload.values.wind) },
    { label: 'Sky', value: valueOrMissing(payload.values.sky) },
    { label: 'Hazards', value: valueOrMissing(payload.values.hazards) },
  ];
}
