-- ============================================================================
-- 494: AI agents are not staff (pilot finding, docs/integrations/RUNNING-AGENTS.md).
--
-- link_team_member_on_membership (264) makes a team_members row for every new
-- company member. An AI agent joins tenant_members with role 'agent', so it got
-- a staff row too, and removing the agent left that row behind: removed agents
-- then showed up as people (e.g. as a seat holder or backup person).
--
-- 1. The trigger skips agent members from now on.
-- 2. Rows already made for agents are switched off, not deleted: other records
--    may point at them, and an inactive row is left out of every people list.
--    They are recognisable by the minted address agent-<uuid>@agents.getautoura.net
--    (the same shape the signup trigger checks, migration 480).
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION link_team_member_on_membership()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_name TEXT;
BEGIN
  -- AI agents are members so row security covers them, but they are not staff.
  IF NEW.role = 'agent' THEN
    RETURN NEW;
  END IF;

  SELECT up.email, up.full_name
    INTO v_email, v_name
    FROM user_profiles up
   WHERE up.id = NEW.user_id;

  -- Signup trigger inserts tenant_members before user_profiles; the auth
  -- row always exists by now.
  IF v_email IS NULL THEN
    SELECT au.email,
           COALESCE(au.raw_user_meta_data->>'full_name', SPLIT_PART(au.email, '@', 1))
      INTO v_email, v_name
      FROM auth.users au
     WHERE au.id = NEW.user_id;
  END IF;

  IF v_email IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO team_members (tenant_id, name, email, role, user_id)
  VALUES (
    NEW.tenant_id,
    COALESCE(NULLIF(v_name, ''), SPLIT_PART(v_email, '@', 1)),
    v_email,
    CASE NEW.role
      WHEN 'owner'   THEN 'owner'
      WHEN 'admin'   THEN 'manager'
      WHEN 'manager' THEN 'manager'
      ELSE 'staff'
    END,
    NEW.user_id
  )
  ON CONFLICT (tenant_id, email) DO UPDATE SET user_id = EXCLUDED.user_id;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never let directory bookkeeping abort a signup / membership insert.
  RAISE WARNING 'link_team_member_on_membership failed for user % tenant %: %',
    NEW.user_id, NEW.tenant_id, SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

UPDATE public.team_members
   SET is_active = false
 WHERE email ~ '^agent-[0-9a-f-]{36}@agents\.getautoura\.net$'
   AND is_active IS DISTINCT FROM false;

COMMIT;
