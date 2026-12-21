# Architecture — SpendLens

SpendLens is a modular monolith built with Next.js App Router, React, TypeScript (strict), Tailwind CSS, Supabase (PostgreSQL), Upstash Redis, and Resend.

## System Overview

```mermaid
flowchart TD
    subgraph Browser
      WF["WorkloadForm (localStorage draft)"]
      AI_UI["IntakeBox (plain English)"]
      CALC["calculateReport() + PRODUCTION_CATALOG"]
      RV["ReportView + LeverChart"]
      LCF["LeadCaptureForm (submissionId)"]
    end

    subgraph API["Next.js Route Handlers (Node.js runtime)"]
      INTAKE_API["POST /api/intake"]
      REPORT_API["POST /api/reports"]
      LEAD_API["POST /api/leads"]
      HEALTH_API["GET /api/health"]
    end

    subgraph External["External Services (lazy, fail-closed)"]
      REDIS["Upstash Redis (rate limits + Lua spend cap)"]
      LLM["OpenAI-compatible LLM (extraction only)"]
      DB["Supabase Postgres (reports + leads, RLS)"]
      RESEND["Resend (transactional email)"]
    end

    subgraph Public["Public SSR Routes"]
      SHARE["GET /r/[id] (read-only, noindex)"]
      OG["GET /r/[id]/opengraph-image (1200x630 PNG)"]
    end

    WF --> CALC --> RV
    AI_UI --> INTAKE_API --> REDIS
    INTAKE_API --> LLM
    INTAKE_API --> WF
    RV --> REPORT_API --> REDIS
    REPORT_API --> DB
    LCF --> LEAD_API --> REDIS
    LEAD_API --> DB
    LEAD_API --> RESEND
    DB --> SHARE
    DB --> OG
```

## Key Architectural Decisions

- **Why Next.js & TypeScript (strict):** Single deployable full-stack codebase with App Router SSR for shareable `/r/[id]` pages, built-in `next/og` `ImageResponse`, and shared strict domain types across client, engine, validation, and API layers.
- **Why Supabase / PostgreSQL:** Durable immutable storage for `reports` (JSONB `input` + `result` snapshots keyed by `public_id` and UUID `id`) and `leads` with strict Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, all public roles revoked, `service_role` only).
- **Why Upstash Redis:** Serverless HTTP Redis supports atomic Lua scripts (`eval`) for sliding/fixed-window rate limiting and integer micro-USD daily spend reservation without managing persistent TCP pools.
- **Why the LLM does extraction only:** LLMs hallucinate arithmetic and pricing. `POST /api/intake` extracts nullable structured draft fields validated by strict Zod schemas (`src/lib/validation/intake-schema.ts`) and normalized in `src/features/intake/normalize.ts`; users review inferred fields before running `calculateReport`.
- **Why the browser runs the pure calculator:** `src/features/cost-engine/calculator.ts` is pure TypeScript with no React, Next.js, network, DB, randomness, or clock dependencies. Manual analysis works instantly with zero environment variables and zero signup wall.
- **Why saved reports are recomputed on the server:** `POST /api/reports` and `POST /api/leads` reject client-supplied `result` payloads (strict Zod schema), strip private labels via `sanitizeLinesForSharing`, and recompute the report using `calculateReport` and `PRODUCTION_CATALOG`.
- **How discount stacking avoids double counting:** Per-segment evaluation runs sequentially (`list -> cache -> batch -> committed`). When `batchStacksWithCache` is false or unconfirmed, batch applies only `min(list * (1 - batchDiscount), afterCache)`. Negative model-switch contributions are preserved un-clamped so `sum(levers) === baselineMonthly - finalMonthly`.
- **How idempotency prevents duplicate side effects:** Lead submissions carry a client-generated `submissionId` UUID enforced by unique index `leads_submission_uidx` plus composite index `leads_report_email_intent_uidx`. Only the successful DB insert winner calls Resend with `Idempotency-Key: spendlens/lead/<submissionId>`.
- **Privacy & failure handling:** Client IPs and email recipients are HMAC-SHA256 hashed using `RATE_LIMIT_SALT` before hitting Redis (production fails closed if `RATE_LIMIT_SALT` is unset). Public DTOs (`toPublicReport`) whitelist fields explicitly and never include emails, companies, roles, or private labels. All external integrations fail closed with safe `503` responses while keeping the manual calculator usable.

## Configured Bounds (from code)

| Boundary | Limit | File |
| :--- | :--- | :--- |
| Workloads per report | `1` – `10` | `src/features/workload/schema.ts` |
| Monthly requests / line | `0` – `10,000,000,000` | `src/features/workload/schema.ts` |
| Avg input / output tokens | `0` – `2,000,000` / `0` – `500,000` | `src/features/workload/schema.ts` |
| AI intake description | `10` – `1,500` chars (`8 KiB` body cap) | `src/features/intake/service.ts` |
| AI intake rate limits | `5/min`, `30/day` per hashed client | `src/lib/guards/rate-limit.ts` |
| AI daily spend cap | `$2` default, `$5` hard max (micro-USD Lua) | `src/lib/guards/spend-cap.ts` |
| AI timeout | `12s`, no retries | `src/lib/llm/client.ts` |
| Report / lead body cap | `64 KiB` streaming byte check | `src/features/reports/service.ts` |
| Report creation rate limit | `10/hr` per hashed client | `src/lib/guards/rate-limit.ts` |
| Lead rate limits | `5/hr` per client, `3/day` per hashed recipient | `src/lib/guards/rate-limit.ts` |
| Email timeout | `8s`, no retries | `src/lib/email/resend.ts` |

## What Would Need to Change at 10,000 Reports / Day

*(Design estimate only — not load tested.)*

1. **Database indexing & retention:** Partition or archive old `reports` JSONB rows, add read replicas for `/r/[id]`, and enforce automated retention/cleanup for unreferenced draft reports.
2. **Caching OG images & public reports:** Add CDN/ISR caching on immutable `/r/[id]` and `/r/[id]/opengraph-image` responses (since saved snapshots never mutate).
3. **Async email queue:** Move Resend delivery off the request path onto a durable queue (e.g., Upstash QStash) with dead-letter visibility and webhook-driven delivery status updates (`delivered`, `bounced`).
4. **Redis hot keys:** Upgrade Upstash tier and shard per-day spend counters or move rate limiting to the edge/WAF to prevent single-key contention.
5. **Observability:** Add structured server telemetry (latency, error codes, spend-cap hits, email failure rates) without logging PII or raw prompts.
