# Tests & Verification — SpendLens

All automated tests run with Vitest (`npm test`). External services (Supabase, Upstash Redis, LLM provider, Resend) are replaced with deterministic in-memory fakes in unit/service tests.

## Commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Automated Test Files

| Test File | Tests | Scope |
| :--- | :---: | :--- |
| `src/lib/format.test.ts` | 3 | `formatUsd` formatting rules (0 decimals >= $1,000; 2 decimals otherwise; zero) |
| `src/features/cost-engine/calculator.test.ts` | 12 | Cost engine Tests 1–11 (frontier keep, downgrade, cheapest eligible, `not_recommended` excluded, stacking/non-stacking cache+batch, conditional vs `requires_validation` routing, already-efficient, verdict threshold boundaries, signed negative model-change regression, determinism/immutability/zero/overflow/errors) + multi-line aggregation |
| `src/features/workload/schema.test.ts` | 3 | Manual workload Zod validation (1–10 lines, bounds, duplicate IDs, unknown models via `createWorkloadSchema`) |
| `src/lib/validation/intake-schema.test.ts` | 3 | AI intake JSON extraction & strict Zod parsing (plain JSON, single fence, null unstated fields, extra keys, prose rejection, safe error messages) |
| `src/data/catalog.test.ts` | 10 | Production catalog integrity (6 providers, unique IDs, no synthetic fixtures, finite non-negative prices, complete 6-task tier coverage, unsupported features disabled, `calculateReport` integration, reference numerical cross-checks `$900 -> $720` and `$1800 -> $1468 -> $1101 -> $880.80`, cache `minTokens` floor, long-context band boundary) |
| `src/features/workload/persistence.test.ts` | 5 | Assignment example strict validation & lever reconciliation, incomplete draft persistence/restore, corrupt `localStorage` handling, deprecated model review notice, verdict messaging boundaries (`49.99`, `50`, `999.99`, `1000`, already-efficient) |
| `src/features/intake/service.test.ts` | 6 | Bounded body/content-type checks, invalid spend-cap/pricing fail closed, concurrent reservation cap enforcement & UTC day rollover, single idempotent refund / retain on missing usage or timeout, missing config 503 & rate limiting (5/min), normalization with inferred tags |
| `src/features/reports/service.test.ts` | 3 | Rejects invalid/forged `result` payloads, server recomputation + private label sanitization + historical `pricingVersion` preservation, 503 when unconfigured |
| `src/features/leads/email-template.test.ts` | 2 | Subject/HTML/plain-text rendering, HTML escaping, disclaimer & no private fields |
| `src/features/leads/service.test.ts` | 7 | Lead schema validation & email normalization, invalid inputs, honeypot zero side effects, missing config fail closed, client (5/hr) & recipient (3/day) rate limits, internal UUID FK resolution & unknown report 404, retry idempotency / 409 conflict / email `failed` & `skipped` preservation |

**Total automated tests:** 54 tests across 10 files (0 skipped, 0 failed).

## Verification Categories

- **Automated unit/service tests (real execution):** Pure cost engine, Zod schemas, catalog integrity, persistence, micro-USD spend reservation (in-memory), intake normalization, report DTO sanitization, lead idempotency & email template escaping.
- **Mocked integrations:** Upstash Redis (`InMemoryCounterStore`), Supabase repositories (`InMemoryReportRepository`, `InMemoryLeadRepository`), LLM client (`vi.fn()`), and Resend mailer (`vi.fn()`). Real Redis Lua execution was **not** tested against a live Upstash instance here.
- **Live external end-to-end tests:** Not executed in this workspace because no production Supabase, Upstash Redis, LLM, or Resend credentials are configured locally.
