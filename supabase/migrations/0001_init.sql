-- SpendLens initial database schema
-- Run in Supabase SQL editor or via Supabase CLI migrations.

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id text UNIQUE NOT NULL,
  input jsonb NOT NULL,
  result jsonb NOT NULL,
  pricing_version text NOT NULL,
  monthly_savings numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES public.reports(id) ON DELETE SET NULL,
  email text NOT NULL,
  company text,
  intent text NOT NULL,
  monthly_savings numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.reports, public.leads
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON TABLE public.reports TO service_role;
GRANT SELECT, INSERT ON TABLE public.leads TO service_role;
