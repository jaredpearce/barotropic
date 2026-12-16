# Epic 7 implementation notes

## Implemented in this pass

- AI insight route: `POST /api/ai/forecast-insight` returns schema-valid JSON (`summary`, `plainLanguage`, `claims[]` with `evidenceIds`, `meta`).
- Evidence IDs: canonical `ev:<source>:<variable>:<isoTimestamp>` IDs shared by chart series and AI insight.
- Model Compare UI: claims render as buttons; clicking a claim highlights matching chart evidence points/rows.
- Guardrails: per-client rate limit and daily request cap return schema-valid degraded fallback (no error page).
- Eval: 12-case deterministic eval set (`eval/ai-insight/cases/cases.json`) with CI-visible runner/artifact output (`scripts/run-ai-eval.mjs`, `artifacts/ai-eval/*`).
- E2E: full Playwright flow added (`tests/e2e/forecast-flow.spec.ts`) for location -> forecast -> reload -> edit -> share.
- CI workflow added (`.github/workflows/ci.yml`) to run type-check, tests, AI eval (artifact upload), and Playwright E2E.

## Verification run locally

- `bun run test -- src/app/api/ai/forecast-insight/route.unit.test.ts src/lib/ai/ai.unit.test.ts src/lib/ai/limits/store.unit.test.ts src/components/ModelCompare.integration.test.tsx` passed.
- `bun run eval:ai:ci` passed (12/12).

## Remaining manual/external steps

- Run Playwright in CI or local browser-capable environment and record results.
- Run Lighthouse + axe across all screens in a browser-capable environment and record scores in README.
- Add deployed live link and real-user learnings (requires real deployment/user feedback).
