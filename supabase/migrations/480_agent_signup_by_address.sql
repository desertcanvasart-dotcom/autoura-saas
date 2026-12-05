-- ============================================================================
-- 480 — Agent seats: the signup trigger must recognise an agent by its address
-- ============================================================================
-- 479 skipped the signup trigger when app_metadata.kind = 'agent'. On hosted
-- Supabase that never matched: auth's admin createUser inserts the user, then
-- sets app_metadata in a separate UPDATE, so the AFTER INSERT trigger saw no
-- 'kind' and made the agent a brand-new company with itself as owner. The
-- database then picked that company over the real one, and every /api/v1 call
-- was refused ("membership"). Found by the live check on 2026-12-01; the
-- stray company was removed by hand.
--
-- An agent's address is always agent-<uuid>@agents.getautoura.net (minted by
-- lib/agents/admin.ts, never mailed), so the trigger now checks that, and
-- still accepts the app_metadata marker. lib/agents/admin.ts also refuses an
-- agent whose user already belongs to any company.
-- ============================================================================

BEGIN;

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
  -- An agent seat's user (479, fixed in 480). The Agents API makes its
  -- membership itself. Supabase's admin createUser inserts the row FIRST and
  -- writes app_metadata in a later UPDATE, so app_metadata.kind is not there
  -- yet when this fires (the 2026-12-01 live check made a stray company).
  -- The address is: lib/agents/admin.ts mints agent-<uuid>@agents.getautoura.net,
  -- a domain with no mailbox, so no person can sign up with one.
  IF lower(coalesce(NEW.email, '')) LIKE 'agent-%@agents.getautoura.net'
     OR coalesce(to_jsonb(NEW)->'raw_app_meta_data'->>'kind', '') = 'agent' THEN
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
