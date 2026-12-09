-- ============================================
-- 520: traveller accounts (docs/plans/TRAVELLER-ACCOUNT.md, stage A)
-- ============================================
-- A traveller signs in to ONE company, on that company's trip address, with
-- a one-time code sent to their email (or WhatsApp number), and sees their
-- trips with that company (decisions 1–8, owner 2026-12-09).
--
-- Like suppliers (450), travellers are NOT tenant users: an account is never
-- a Supabase auth user and never holds the `authenticated` role, so no
-- tenant policy can match it. Their pages and APIs run with the service
-- role, scoped in code to the account's company and its confirmed address.
--
--   traveller_accounts      one per company + confirmed email or phone.
--   traveller_login_codes   6-digit codes, stored as a hash; 10 minutes, 5 tries.
--   traveller_sessions      the signed-in cookie's token, as a hash;
--                           30 days, revocable (staff "sign out everywhere").

BEGIN;

CREATE TABLE IF NOT EXISTS public.traveller_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- What they sign in with: a lower-cased email, or international digits.
  identity_kind VARCHAR(10) NOT NULL CHECK (identity_kind IN ('email', 'phone')),
  identity TEXT NOT NULL CHECK (
    (identity_kind = 'email' AND identity = lower(identity) AND identity ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
    OR (identity_kind = 'phone' AND identity ~ '^[0-9]{8,15}$')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ,
  disabled_at TIMESTAMPTZ,
  UNIQUE (tenant_id, identity_kind, identity)
);
COMMENT ON TABLE public.traveller_accounts IS
  'A traveller''s sign-in with one company, by email or phone (520). Not a tenant user: service role only; staff read.';

CREATE TABLE IF NOT EXISTS public.traveller_login_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.traveller_accounts(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  channel VARCHAR(20) NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_traveller_login_codes_account ON public.traveller_login_codes (account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.traveller_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.traveller_accounts(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_traveller_sessions_account ON public.traveller_sessions (account_id);

ALTER TABLE public.traveller_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traveller_login_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traveller_sessions ENABLE ROW LEVEL SECURITY;

-- The service role does everything; codes and sessions are for it alone.
DROP POLICY IF EXISTS traveller_accounts_service_role ON public.traveller_accounts;
CREATE POLICY traveller_accounts_service_role ON public.traveller_accounts FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS traveller_login_codes_service_role ON public.traveller_login_codes;
CREATE POLICY traveller_login_codes_service_role ON public.traveller_login_codes FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS traveller_sessions_service_role ON public.traveller_sessions;
CREATE POLICY traveller_sessions_service_role ON public.traveller_sessions FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Staff see which of their travellers have an account and when they last
-- signed in (the client page, stage A part 2). Read only: only the sign-in
-- creates an account, as the service role.
DROP POLICY IF EXISTS traveller_accounts_tenant_read ON public.traveller_accounts;
CREATE POLICY traveller_accounts_tenant_read ON public.traveller_accounts
  FOR SELECT TO authenticated USING (tenant_id = get_user_tenant_id());

COMMIT;
