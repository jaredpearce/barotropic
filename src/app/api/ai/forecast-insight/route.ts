import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAiLimits } from '@/lib/ai/limits/config';
import { checkDailySpendCap, checkRateLimit } from '@/lib/ai/limits/store';
import { degradedInsight, generateDeterministicInsight } from '@/lib/ai/generate';
import { aiInsightRequestSchema, aiInsightResponseSchema } from '@/lib/ai/schema';

export const dynamic = 'force-dynamic';

function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) {
    throw new Error('Request too large');
  }
  return text ? JSON.parse(text) : {};
}

export async function POST(request: Request) {
  const limits = getAiLimits();
  let body: unknown;
  try {
    body = await readJson(request, limits.maxRequestBytes);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid JSON';
    const status = message === 'Request too large' ? 413 : 400;
    return NextResponse.json({ error: { code: 'INVALID_REQUEST', message } }, { status });
  }

  const parsed = aiInsightRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_REQUEST',
          message: 'Invalid AI insight request',
          issues: parsed.error.issues,
        },
      },
      { status: 400 },
    );
  }

  const key = clientKey(request);
  const rate = checkRateLimit(key, limits.rateLimitPerMinute);
  if (!rate.allowed) {
    const payload = degradedInsight('rate_limit');
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))),
      },
    });
  }

  const cap = checkDailySpendCap(key, limits.dailyRequests);
  if (!cap.allowed) {
    const payload = degradedInsight('spend_cap');
    return NextResponse.json(payload, {
      status: 200,
      headers: { 'Retry-After': String(Math.max(1, Math.ceil((cap.resetAt - Date.now()) / 1000))) },
    });
  }

  try {
    const response = generateDeterministicInsight(parsed.data);
    return NextResponse.json(aiInsightResponseSchema.parse(response));
  } catch {
    return NextResponse.json(degradedInsight('invalid_model_output'));
  }
}

export function parseInsightResponseForTest(value: unknown) {
  return aiInsightResponseSchema.parse(value);
}

export const _schemas = { aiInsightRequestSchema, z };
