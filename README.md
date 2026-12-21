# SpendLens — Free LLM Cost Optimizer

SpendLens helps engineering teams estimate where their LLM API spend goes and identify safe, quality-aware savings across right-sizing, traffic routing, prompt caching, batch processing, and hypothetical committed capacity.

- **Live URL:** `TODO(SAM)`
- **Demo video:** `TODO(SAM)`
- **Screenshots:**
  - `TODO(SAM)` — Workload editor (`public/screenshots/01-editor.png`)
  - `TODO(SAM)` — Results dashboard & lever breakdown (`public/screenshots/02-results.png`)
  - `TODO(SAM)` — Shared public report / OG preview (`public/screenshots/03-share.png`)

## Getting Started

```bash
npm install
cp .env.example .env.local
npm run dev
```

The manual calculator runs **100% locally in the browser** with no environment variables required. Optional external services enable plain-English AI intake, persistent shareable reports, and transactional report emails.

## Environment Variables

See [`.env.example`](.env.example) for the complete list of names (never commit `.env.local`):

| Variable | Purpose | Required for |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Canonical site origin for share URLs (no trailing slash) | Share / Email URLs |
| `SUPABASE_URL` | Supabase project URL (server-only) | Reports / Leads |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only, never `NEXT_PUBLIC_`) | Reports / Leads |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL | Rate limits / AI spend cap |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token | Rate limits / AI spend cap |
| `RATE_LIMIT_SALT` | Stable HMAC-SHA256 salt for hashed client IP / recipient keys | Protected APIs in prod |
| `RESEND_API_KEY` | Resend API key (server-only) | Transactional report email |
| `RESEND_FROM_EMAIL` | Verified sender address in Resend | Transactional report email |
| `LLM_PROVIDER` | Optional provider label | AI intake metadata |
| `LLM_BASE_URL` | OpenAI-compatible base URL (e.g. `https://api.openai.com/v1`) | AI intake |
| `LLM_API_KEY` | Server-only LLM API key | AI intake |
| `LLM_MODEL` | Server-selected extraction model ID | AI intake |
| `LLM_INPUT_PRICE_PER_M` | Documented input USD per 1M tokens for reservation math | AI intake |
| `LLM_OUTPUT_PRICE_PER_M` | Documented output USD per 1M tokens for reservation math | AI intake |
| `LLM_MAX_INPUT_TOKENS` | Documented provider max input token bound for worst-case cap | AI intake |
| `LLM_DAILY_CAP_USD` | Daily AI spend cap in USD (default `2`, hard max `5`) | AI intake |

## Database Setup (Supabase)

Run migrations **in order** in the Supabase SQL editor (or via Supabase CLI):

1. [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) — creates `public.reports` and `public.leads`, enables RLS, revokes public/anon/authenticated access, grants `service_role` select/insert.
2. [`supabase/migrations/0002_leads_hardening.sql`](supabase/migrations/0002_leads_hardening.sql) — adds `email_status`, `submission_id`, `role`, `spend_band`, check constraints, unique idempotency indexes, and `GRANT UPDATE (email_status)` to `service_role`.

## Service Setup & Vercel Deployment

1. **Upstash Redis:** Create a serverless Redis database and copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
2. **LLM (optional):** Configure an OpenAI-compatible endpoint with `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, documented prices, and `LLM_MAX_INPUT_TOKENS`. Also set a hard spending limit on the provider dashboard.
3. **Resend (optional):** Verify your sending domain and set `RESEND_API_KEY` and `RESEND_FROM_EMAIL`.
4. **Vercel:** Import the GitHub repository, set all required env vars (including a random stable `RATE_LIMIT_SALT` and `NEXT_PUBLIC_SITE_URL`), and deploy. Check `GET /api/health` to confirm configuration presence booleans.

## Five Key Engineering Decisions

1. **Deterministic pure cost engine (`src/features/cost-engine/calculator.ts`):** All math runs identically in the browser and on the server with zero external dependencies, signed lever reconciliation, and no premature rounding.
2. **Extraction-only AI intake:** The LLM never computes prices or savings; it outputs strict nullable JSON validated by Zod and reviewed by the user before calculation.
3. **Atomic micro-USD daily spend cap:** Upstash Redis Lua script reserves worst-case request cost before calling the LLM and refunds unused budget once after verified usage (retaining on timeout/missing usage).
4. **Server-authoritative public snapshots:** `POST /api/reports` and `POST /api/leads` reject client-supplied results, sanitize private labels, recompute on the server, and render historical snapshots with their original `pricingVersion`.
5. **Fail-closed security boundaries:** Missing Redis, Supabase, Resend, or `RATE_LIMIT_SALT` configuration safely disables protected APIs while keeping the browser-based calculator 100% functional.

## Known Limitations

- **Pricing snapshots & quality tiers:** Rates reflect official docs as of `2026-12-20`; quality tiers, `cacheHitRate` (`0.90`), and `routingEasyShare` are heuristics, not guarantees.
- **Meterline commitment discount:** Fictional 20% assumption for this assignment, not a verified negotiated contract.
- **Email domain verification:** Sending via Resend to external recipients requires a verified sender domain; unconfigured email stores leads as `skipped`.
- **Price-alert interest only:** The `price_alert` intent records user interest in Postgres; automated price monitoring and alert emails are not implemented in this MVP.
- **Concurrent lead race:** Simultaneous requests for the same email/intent creating reports from raw lines could leave an unused report row before the lead unique constraint rejects the duplicate insert.
- **External integrations unverified locally:** Live Supabase, Upstash Redis, LLM, and Resend credentials were not configured in this workspace; verify end-to-end after deployment (`TODO(SAM)`).

## Scripts

```bash
npm run dev        # local dev server
npm run lint       # ESLint check
npm run typecheck  # tsc --noEmit
npm test           # Vitest suite
npm run build      # production build
```
