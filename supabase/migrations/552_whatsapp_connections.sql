-- ============================================================================
-- 552 — Each company's own WhatsApp connection on Meta
-- ============================================================================
-- docs/plans/CONNECT-WHATSAPP.md, stage A. Until now every number on Meta sat
-- in the platform's own WhatsApp account and used one platform token. A
-- company that connects itself (Meta's Embedded Signup, stage B) has its own
-- WhatsApp account and its own token.
--
-- whatsapp_connections: at most ONE row per company. No row = as before
-- (Twilio, or the platform's Meta account). Disconnecting deletes the row, and
-- the token with it; the chats stay.
--   state   'pending'          sign-up not finished. Not used for anything yet.
--           'active'           messages go out and come in through it.
--           'needs_attention'  Meta refused or removed it. Still the company's
--                              connection: sends fail with a reason rather
--                              than going from another number.
--   access_token_sealed, pin_sealed   encrypted by the app
--                              (lib/token-crypto.ts); never in plain text.
--
-- One number, and one phone number ID, belongs to one company.
--
-- RLS is on with NO policy, and anon/authenticated hold no grant: the service
-- role only. Nothing writes to it yet, so applying this changes nothing.
-- Idempotent: safe to re-run.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.whatsapp_connections (
  tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'active', 'needs_attention')),
  waba_id TEXT CHECK (waba_id ~ '^[0-9]+$'),
  phone_number_id TEXT CHECK (phone_number_id ~ '^[0-9]+$'),
  number TEXT CHECK (number ~ '^\+[1-9][0-9]{7,14}$'),
  meta_business_id TEXT CHECK (meta_business_id ~ '^[0-9]+$'),
  access_token_sealed TEXT,
  token_expires_at TIMESTAMPTZ,
  pin_sealed TEXT,
  -- Why it is not working, in words an admin can read. Never a token.
  problem TEXT,
  connected_by UUID,
  connected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT whatsapp_connections_one_company_per_number UNIQUE (number),
  CONSTRAINT whatsapp_connections_one_company_per_number_id UNIQUE (phone_number_id),
  -- Only an unfinished sign-up may lack a part.
  CONSTRAINT whatsapp_connections_whole CHECK (
    state = 'pending'
    OR (waba_id IS NOT NULL AND phone_number_id IS NOT NULL AND number IS NOT NULL AND access_token_sealed IS NOT NULL)
  )
);

COMMENT ON TABLE public.whatsapp_connections IS
  'A company''s own WhatsApp account on Meta (552). Holds its sealed access token: service role only.';
COMMENT ON COLUMN public.whatsapp_connections.connected_by IS
  'The admin (auth user id) who connected it.';

ALTER TABLE public.whatsapp_connections ENABLE ROW LEVEL SECURITY;
-- No policy on purpose: nobody but the service role.
REVOKE ALL ON public.whatsapp_connections FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public.whatsapp_connections FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON public.whatsapp_connections FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_connections TO service_role;
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
