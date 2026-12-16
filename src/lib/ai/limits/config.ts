function readInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

export function getAiLimits() {
  return {
    rateLimitPerMinute: readInt('AI_RATE_LIMIT_PER_MINUTE', 10),
    dailyRequests: readInt('AI_DAILY_REQUEST_CAP', 200),
    maxRequestBytes: readInt('AI_MAX_REQUEST_BYTES', 50_000),
  };
}
