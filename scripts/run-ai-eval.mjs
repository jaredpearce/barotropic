import fs from 'node:fs';
import path from 'node:path';
import { generateDeterministicInsight } from '../src/lib/ai/generate.ts';
import { aiInsightRequestSchema, aiInsightResponseSchema } from '../src/lib/ai/schema.ts';

const casesPath = path.resolve('eval/ai-insight/cases/cases.json');
const outDir = path.resolve('artifacts/ai-eval');
fs.mkdirSync(outDir, { recursive: true });
const cases = JSON.parse(fs.readFileSync(casesPath, 'utf8'));

const results = [];
let failed = 0;
for (const item of cases) {
  const request = aiInsightRequestSchema.parse(item.request);
  const response = generateDeterministicInsight(request);
  const parsed = aiInsightResponseSchema.safeParse(response);
  const knownIds = new Set(request.evidence.map((e) => e.id));
  const unknownClaimIds = response.claims
    .flatMap((c) => c.evidenceIds)
    .filter((id) => !knownIds.has(id));
  const ok =
    parsed.success &&
    unknownClaimIds.length === 0 &&
    typeof response.summary === 'string' &&
    typeof response.plainLanguage === 'string';
  if (!ok) failed += 1;
  results.push({
    name: item.name,
    ok,
    unknownClaimIds,
    claimCount: response.claims.length,
    summary: response.summary,
  });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${item.name} claims=${response.claims.length}`);
}

const payload = { total: cases.length, failed, passed: cases.length - failed, results };
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(payload, null, 2));
fs.writeFileSync(
  path.join(outDir, 'summary.md'),
  `# AI eval\n\n- Total: ${payload.total}\n- Passed: ${payload.passed}\n- Failed: ${payload.failed}\n`,
);
console.log(`AI eval: ${payload.passed}/${payload.total} passed`);
if (failed > 0) process.exit(1);
