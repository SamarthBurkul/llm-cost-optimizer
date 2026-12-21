-- SpendLens leads hardening migration
-- Run AFTER 0001_init.sql in Supabase SQL editor or via Supabase CLI migrations.
-- Does not drop or delete any existing rows.

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS email_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS submission_id uuid,
  ADD COLUMN IF NOT EXISTS role text,
  ADD COLUMN IF NOT EXISTS spend_band text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'leads_email_status_check'
  ) THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_email_status_check
      CHECK (email_status IN ('pending', 'sent', 'failed', 'skipped'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'leads_intent_check'
  ) THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_intent_check
      CHECK (intent IN ('report', 'call', 'price_alert'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS leads_submission_uidx
  ON public.leads (submission_id)
  WHERE submission_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS leads_report_email_intent_uidx
  ON public.leads (report_id, lower(email), intent)
  WHERE report_id IS NOT NULL;

-- Ensure RLS stays enabled and public roles stay revoked.
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.reports, public.leads
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON TABLE public.reports TO service_role;
GRANT SELECT, INSERT ON TABLE public.leads TO service_role;
GRANT UPDATE (email_status) ON TABLE public.leads TO service_role;
