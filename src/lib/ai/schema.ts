import { z } from 'zod';
import { AI_SOURCE_IDS, AI_VARIABLE_IDS, parseEvidenceId } from './evidence-id';

export const aiSourceIdSchema = z.enum(AI_SOURCE_IDS);
export const aiVariableIdSchema = z.enum(AI_VARIABLE_IDS);

export const evidenceCatalogItemSchema = z.object({
  id: z.string().min(1),
  source: aiSourceIdSchema,
  variable: aiVariableIdSchema,
  timestamp: z.string().datetime(),
  value: z.number().finite().nullable(),
  runTime: z.string().datetime().nullable().optional(),
  retrievedAt: z.string().datetime().nullable().optional(),
  label: z.string().min(1),
});

export const aiInsightRequestSchema = z.object({
  locationLabel: z.string().min(1).max(200),
  variable: aiVariableIdSchema,
  evidence: z.array(evidenceCatalogItemSchema).max(500),
});

export type AiInsightRequest = z.infer<typeof aiInsightRequestSchema>;
export type EvidenceCatalogItem = z.infer<typeof evidenceCatalogItemSchema>;

export const aiClaimSchema = z.object({
  id: z.string().min(1).max(120),
  text: z.string().min(1).max(500),
  evidenceIds: z.array(z.string().min(1)).min(1).max(20),
});

export const aiInsightMetaSchema = z.object({
  degraded: z.boolean(),
  reason: z
    .enum(['rate_limit', 'spend_cap', 'provider_unavailable', 'invalid_model_output'])
    .nullable(),
});

export const aiInsightResponseSchema = z
  .object({
    summary: z.string().min(1).max(1200),
    plainLanguage: z.string().min(1).max(2000),
    claims: z.array(aiClaimSchema).max(12),
    meta: aiInsightMetaSchema,
  })
  .superRefine((value, ctx) => {
    for (const [index, claim] of value.claims.entries()) {
      for (const evidenceId of claim.evidenceIds) {
        if (!parseEvidenceId(evidenceId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['claims', index, 'evidenceIds'],
            message: `Invalid evidence id: ${evidenceId}`,
          });
          return;
        }
      }
    }
  });

export type AiClaim = z.infer<typeof aiClaimSchema>;
export type AiInsightResponse = z.infer<typeof aiInsightResponseSchema>;

export function isAiInsightResponse(value: unknown): value is AiInsightResponse {
  return aiInsightResponseSchema.safeParse(value).success;
}
