-- ============================================================================
-- 549 — Website webhooks: one secret per brand
-- ============================================================================
-- Conversational CRM, phase 0 (docs/audits/conversational-crm-audit.md, X3).
--
-- The two website webhooks (/api/webhooks/concierge, /api/webhooks/website-lead)
-- were signed with ONE secret for every brand (CONCIERGE_WEBHOOK_SECRET), and
-- the company was taken from the `brand` field of the request body. Any
-- website that held the secret could file briefs and enquiries into ANY mapped
-- company by writing another brand's name.
--
-- Now each brand has its own secret, and the brand comes from the secret that
-- verified the request (lib/website-webhook-auth.ts). A body naming another
-- brand is refused.
--
-- website_webhook_secrets — one row per brand that has its own secret
--   secret_ciphertext            the secret, sealed with AES-256-GCM under
--                                EVENTS_SECRET_KEY (lib/events/secrets.ts,
--                                "evs:v1:…"). Never stored readable. It must
--                                be recoverable, not just hashed: verifying an
--                                HMAC needs the secret itself.
--   previous_secret_ciphertext,  the secret before the last rotation, still
--   previous_secret_expires_at   accepted until that time (the changeover).
--   shared_secret_allowed        while true, the old shared secret is still
--                                accepted for this brand, so no enquiry is
--                                lost between creating the brand's secret and
--                                the website starting to use it. Turned off
--                                by a super admin once the site has switched.
--   last_own_used_at,            when a request for this brand last verified
--   last_shared_used_at          with its own / the shared secret: how the
--                                super admin sees the site has switched.
--   created_by, rotated_by       who (auth user id).
--
-- Separate from concierge_brand_mappings on purpose: that table is readable
-- by the mapped company's members; this one is not. RLS is on with NO policy
-- and no grant to anon/authenticated: service role only, behind
-- requireSuperAdmin (app/api/super-admin/concierge-brands/secret).
--
-- Idempotent: safe to re-run. Creates no secret and changes no behaviour by
-- itself: with no rows, every brand goes on verifying with the shared secret.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.website_webhook_secrets (
  brand_key TEXT PRIMARY KEY
    REFERENCES public.concierge_brand_mappings(brand_key) ON UPDATE CASCADE ON DELETE CASCADE,
  secret_ciphertext TEXT NOT NULL CHECK (secret_ciphertext LIKE 'evs:v1:%'),
  previous_secret_ciphertext TEXT CHECK (previous_secret_ciphertext IS NULL OR previous_secret_ciphertext LIKE 'evs:v1:%'),
  previous_secret_expires_at TIMESTAMPTZ,
  shared_secret_allowed BOOLEAN NOT NULL DEFAULT true,
  last_own_used_at TIMESTAMPTZ,
  last_shared_used_at TIMESTAMPTZ,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  rotated_by UUID,
  rotated_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT website_webhook_secrets_previous_whole CHECK (
    (previous_secret_ciphertext IS NULL) = (previous_secret_expires_at IS NULL)
  )
);

COMMENT ON TABLE public.website_webhook_secrets IS
  'Each brand''s own signing secret for the website webhooks (549), sealed at rest. '
  'Service role only; managed by super admins.';
COMMENT ON COLUMN public.website_webhook_secrets.shared_secret_allowed IS
  'While true the old shared secret (CONCIERGE_WEBHOOK_SECRET) still works for this brand. '
  'Turn off once the website signs with its own secret.';

ALTER TABLE public.website_webhook_secrets ENABLE ROW LEVEL SECURITY;
-- No policy on purpose: nobody but the service role.
REVOKE ALL ON public.website_webhook_secrets FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public.website_webhook_secrets FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON public.website_webhook_secrets FROM authenticated;
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
