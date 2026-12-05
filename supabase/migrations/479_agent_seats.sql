-- ============================================================================
-- 479 — Agent seats (read-only): the agent role, tokens, activity, pilot flag
-- ============================================================================
-- docs/integrations/PLAN.md, Part B / Phase 2. A company's own AI agent ("My
-- Company") gets a seat of its own: a member with the role 'agent', reached
-- only through /api/v1 with a bearer token that carries a fixed set of
-- permissions (scopes). It never gets a browser session.
--
-- How an /api/v1 request runs (lib/agents/db.ts, withAgent)
--   * The web service connects as the login role autoura_agent_api through the
--     Supabase pooler (AGENT_API_DATABASE_URL). That role has NO privileges of
--     its own: it may only switch to `authenticated`, and run the two
--     functions below.
--   * agent_authenticate(token hash) says whether the token is live and whose
--     it is; then, per request: BEGIN; SET LOCAL ROLE authenticated;
--     set_config('request.jwt.claims', '{"sub": <agent>}', true). Every
--     existing row-level security policy then treats the agent exactly as a
--     member of its company. Nothing survives the transaction (checked on
--     hosted Supabase, Phase 0, 2026-12-01).
--   * agent_record_activity() logs every call, allowed or refused.
--
-- No JWT is ever signed, and the service role is never used for agent reads.
--
-- The login role is created WITHOUT a password. Before /api/v1 can work the
-- operator sets one, once, outside version control:
--     ALTER ROLE autoura_agent_api PASSWORD '<random>';
-- and puts the pooler URL in AGENT_API_DATABASE_URL on the web service only.
--
-- Agents are off for every company until tenants.agents_enabled is set (the
-- pilot is Travel2Egypt, D3). Up to 2 agent seats per company, and agents
-- never count toward the plan's people seats (D7, lib/usage-limits.ts).
-- ============================================================================

BEGIN;

-- ---------- the role 'agent' on a membership ----------

ALTER TABLE public.tenant_members DROP CONSTRAINT IF EXISTS tenant_members_role_check;
ALTER TABLE public.tenant_members ADD CONSTRAINT tenant_members_role_check
  CHECK (role IN ('owner', 'admin', 'manager', 'member', 'viewer', 'agent'));

-- ---------- the pilot switch ----------

ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS agents_enabled BOOLEAN NOT NULL DEFAULT false;

-- ---------- agent seats ----------

-- One row per agent. id IS the agent's auth user id (a user with no password,
-- banned from signing in, app_metadata.kind = 'agent'), so auth.uid() inside
-- an /api/v1 transaction is this id.
CREATE TABLE IF NOT EXISTS public.agents (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  description TEXT CHECK (description IS NULL OR length(description) <= 300),
  -- Which ready-made set it was created from (shown in the list; the token's
  -- scopes are what count).
  preset TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agents_tenant ON public.agents (tenant_id);

-- A token is shown once (aut_agent_<prefix>_<secret>); only its SHA-256 is kept.
CREATE TABLE IF NOT EXISTS public.agent_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  prefix TEXT NOT NULL UNIQUE,
  token_hash TEXT NOT NULL UNIQUE,
  scopes TEXT[] NOT NULL CHECK (cardinality(scopes) > 0),
  expires_at TIMESTAMPTZ NOT NULL,
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_tokens_agent ON public.agent_tokens (agent_id);
CREATE INDEX IF NOT EXISTS agent_tokens_tenant ON public.agent_tokens (tenant_id);

-- Every /api/v1 call, allowed or refused. Kept 90 days (agent_prune_activity).
CREATE TABLE IF NOT EXISTS public.agent_activity (
  id BIGSERIAL PRIMARY KEY,
  tenant_id UUID NOT NULL,
  agent_id UUID NOT NULL,
  token_id UUID NOT NULL,
  method TEXT NOT NULL,
  route TEXT NOT NULL,
  scope TEXT,
  status INTEGER NOT NULL,
  record_ids TEXT[],
  duration_ms INTEGER,
  at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS agent_activity_agent ON public.agent_activity (tenant_id, agent_id, at DESC);
CREATE INDEX IF NOT EXISTS agent_activity_token ON public.agent_activity (token_id, at DESC);
CREATE INDEX IF NOT EXISTS agent_activity_at ON public.agent_activity (at);

-- Server-only, like 478: the Agents screen goes through admin-only API routes
-- with the service role; agents themselves reach these through the functions.
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agents, public.agent_tokens, public.agent_activity FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.agent_activity_id_seq FROM anon, authenticated;

-- ---------- the database login role ----------

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'autoura_agent_api') THEN
    CREATE ROLE autoura_agent_api LOGIN NOINHERIT;
  END IF;
END $$;
-- CREATE ROLE's defaults are already NOSUPERUSER NOCREATEDB NOCREATEROLE
-- NOBYPASSRLS; hosted Supabase's postgres may not restate them (only a
-- superuser may touch SUPERUSER/BYPASSRLS), so only NOINHERIT is reasserted.
ALTER ROLE autoura_agent_api NOINHERIT;
-- May switch to `authenticated`, never inherit what it can do.
GRANT authenticated TO autoura_agent_api WITH INHERIT FALSE, SET TRUE;
GRANT USAGE ON SCHEMA public TO autoura_agent_api;

-- ---------- functions ----------

-- Is the signed-in user an active agent of the company they are working in?
-- (user_has_role(varchar) counts owners and admins as every role, so it can't
-- be used for this.)
CREATE OR REPLACE FUNCTION public.agent_is_current()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM tenant_members m
     WHERE m.user_id = auth.uid()
       AND m.tenant_id = get_user_tenant_id()
       AND m.role = 'agent'
       AND m.status = 'active'
  )
$$;

-- Whose token is this, and may it be used now? One row: ok, and if not, why.
-- Run by autoura_agent_api BEFORE it switches to `authenticated`. Rate limit:
-- at most p_per_minute calls per token in the last minute (refused calls
-- count too, so a hammering client is slowed rather than charged nothing).
CREATE OR REPLACE FUNCTION public.agent_authenticate(p_token_hash TEXT, p_per_minute INTEGER DEFAULT 120)
RETURNS TABLE (ok BOOLEAN, reason TEXT, token_id UUID, tenant_id UUID, agent_id UUID, scopes TEXT[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t agent_tokens%ROWTYPE;
  v_agent agents%ROWTYPE;
  v_enabled BOOLEAN;
  v_member TEXT;
  v_recent INTEGER;
BEGIN
  SELECT * INTO t FROM agent_tokens WHERE token_hash = p_token_hash;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'unknown_token', NULL::uuid, NULL::uuid, NULL::uuid, NULL::text[]; RETURN;
  END IF;
  IF t.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT false, 'revoked', t.id, t.tenant_id, t.agent_id, NULL::text[]; RETURN;
  END IF;
  IF t.expires_at <= now() THEN
    RETURN QUERY SELECT false, 'expired', t.id, t.tenant_id, t.agent_id, NULL::text[]; RETURN;
  END IF;

  SELECT * INTO v_agent FROM agents WHERE id = t.agent_id;
  IF NOT FOUND OR v_agent.status <> 'active' OR v_agent.tenant_id <> t.tenant_id THEN
    RETURN QUERY SELECT false, 'agent_suspended', t.id, t.tenant_id, t.agent_id, NULL::text[]; RETURN;
  END IF;

  SELECT agents_enabled INTO v_enabled FROM tenants WHERE id = t.tenant_id;
  IF NOT coalesce(v_enabled, false) THEN
    RETURN QUERY SELECT false, 'agents_disabled', t.id, t.tenant_id, t.agent_id, NULL::text[]; RETURN;
  END IF;

  SELECT m.status INTO v_member FROM tenant_members m
   WHERE m.user_id = t.agent_id AND m.tenant_id = t.tenant_id AND m.role = 'agent';
  IF v_member IS DISTINCT FROM 'active' THEN
    RETURN QUERY SELECT false, 'agent_suspended', t.id, t.tenant_id, t.agent_id, NULL::text[]; RETURN;
  END IF;

  SELECT count(*) INTO v_recent FROM agent_activity a
   WHERE a.token_id = t.id AND a.at > clock_timestamp() - interval '1 minute';
  IF v_recent >= greatest(p_per_minute, 1) THEN
    RETURN QUERY SELECT false, 'rate_limited', t.id, t.tenant_id, t.agent_id, NULL::text[]; RETURN;
  END IF;

  -- Throttled, so a busy agent doesn't rewrite its token row every call.
  IF t.last_used_at IS NULL OR t.last_used_at < now() - interval '1 minute' THEN
    UPDATE agent_tokens SET last_used_at = now() WHERE id = t.id;
  END IF;

  RETURN QUERY SELECT true, NULL::text, t.id, t.tenant_id, t.agent_id, t.scopes;
END;
$$;

-- One line in the agent's activity log. Company and agent come from the token,
-- never from the caller.
CREATE OR REPLACE FUNCTION public.agent_record_activity(
  p_token_id UUID, p_method TEXT, p_route TEXT, p_scope TEXT, p_status INTEGER,
  p_record_ids TEXT[] DEFAULT NULL, p_duration_ms INTEGER DEFAULT NULL
) RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO agent_activity (tenant_id, agent_id, token_id, method, route, scope, status, record_ids, duration_ms)
  SELECT t.tenant_id, t.agent_id, t.id, left(p_method, 10), left(p_route, 200), left(p_scope, 40), p_status,
         (SELECT array_agg(left(x, 64)) FROM unnest(p_record_ids[1:100]) x), p_duration_ms
    FROM agent_tokens t WHERE t.id = p_token_id
$$;

CREATE OR REPLACE FUNCTION public.agent_prune_activity(p_keep_days INTEGER DEFAULT 90)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  DELETE FROM agent_activity WHERE at < now() - make_interval(days => greatest(p_keep_days, 1));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.agent_authenticate(text, integer)',
    'public.agent_record_activity(uuid, text, text, text, integer, text[], integer)',
    'public.agent_prune_activity(integer)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.agent_authenticate(text, integer) TO autoura_agent_api;
GRANT EXECUTE ON FUNCTION public.agent_record_activity(uuid, text, text, text, integer, text[], integer) TO autoura_agent_api;
REVOKE ALL ON FUNCTION public.agent_is_current() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agent_is_current() TO authenticated, service_role;

-- ---------- GET /api/v1/events: agents read their own company's events ----------

-- 478 closed the log to `authenticated`; agents get SELECT back, and the
-- policy lets only an active agent see only its own company's built events.
-- A person signed in to the app matches no row.
GRANT SELECT ON public.outbound_event_log TO authenticated;
DROP POLICY IF EXISTS outbound_event_log_agent_read ON public.outbound_event_log;
CREATE POLICY outbound_event_log_agent_read ON public.outbound_event_log
  FOR SELECT TO authenticated
  USING (company_id = get_user_tenant_id() AND built_at IS NOT NULL AND agent_is_current());

-- A company is "watched" (its triggers record events) when it has a webhook
-- OR a live agent token that may read events — otherwise /v1/events would
-- always be empty for a company that uses agents without webhooks.
CREATE OR REPLACE FUNCTION public.events_is_watched(p_company UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_company IS NOT NULL
     AND (
       EXISTS (SELECT 1 FROM event_subscriptions WHERE tenant_id = p_company)
       OR EXISTS (
         SELECT 1 FROM agent_tokens t JOIN tenants c ON c.id = t.tenant_id
          WHERE t.tenant_id = p_company AND c.agents_enabled
            AND t.revoked_at IS NULL AND t.expires_at > now()
            AND 'events:read' = ANY (t.scopes)
       )
     )
$$;

-- ---------- signup: an agent's auth user is not a new company ----------

-- Creating the agent's auth user fires on_auth_user_created. Without this
-- early return it would make a brand-new company with the agent as its owner.
CREATE OR REPLACE FUNCTION public.handle_new_user_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_tenant_id UUID;
  v_company_name VARCHAR(255);
  v_invited_tenant UUID;
BEGIN
  -- 479: an agent seat's user. The Agents API creates its membership itself.
  -- (Read through to_jsonb so a stripped-down auth.users without the column,
  -- as in the migration-replay test harness, still works.)
  IF coalesce(to_jsonb(NEW)->'raw_app_meta_data'->>'kind', '') = 'agent' THEN
    RETURN NEW;
  END IF;

  -- Both signals, in cheap-first order: the metadata flag costs nothing, the
  -- invitation lookup is only run when the flag claims there is one.
  IF NEW.raw_user_meta_data ? 'invited_to_tenant' THEN
    v_invited_tenant := public.pending_invitation_tenant(NEW.email);
  END IF;

  IF v_invited_tenant IS NOT NULL THEN
    -- An invitee joins an existing company. No tenant, no membership, no
    -- features row: /api/invitations/accept creates the membership from the
    -- token, and that membership IS the grant — there is no longer a second
    -- role to write here.
    SELECT t.company_name INTO v_company_name
      FROM tenants t WHERE t.id = v_invited_tenant;

    INSERT INTO user_profiles (id, email, full_name, company_name, is_active)
    VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), v_company_name, true)
    ON CONFLICT (id) DO UPDATE SET
      email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      company_name = EXCLUDED.company_name,
      updated_at = NOW();

    RETURN NEW;
  END IF;

  -- ---- ordinary signup: 356's body, less the retired profile role ------
  v_company_name := COALESCE(
    NEW.raw_user_meta_data->>'company_name',
    SPLIT_PART(NEW.email, '@', 1) || '''s Company'
  );

  INSERT INTO tenants (company_name, contact_email)
  VALUES (v_company_name, NEW.email)
  RETURNING id INTO v_tenant_id;

  INSERT INTO tenant_members (tenant_id, user_id, role, status, joined_at)
  VALUES (v_tenant_id, NEW.id, 'owner', 'active', NOW());

  INSERT INTO user_profiles (id, email, full_name, company_name, is_active)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), v_company_name, true)
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    company_name = EXCLUDED.company_name,
    updated_at = NOW();

  INSERT INTO tenant_features (
    tenant_id, primary_color, secondary_color, custom_settings,
    onboarding_completed, onboarding_step
  ) VALUES (
    v_tenant_id, '#2d3b2d', '#263A29', '{}'::jsonb, false, 0
  );

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING '[SIGNUP] FAILED for user %: % (SQLSTATE: %)', NEW.email, SQLERRM, SQLSTATE;
    RAISE;
END;
$function$;

COMMIT;
