-- Phase 0 scratch schema: Supabase's auth roles and auth.uid(), plus the
-- Autoura pieces the agent identity depends on (migration 414's
-- get_user_tenant_id, 030's user_has_role, the clients policies).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Supabase roles (as on a hosted project)
CREATE ROLE anon NOLOGIN NOINHERIT;
CREATE ROLE authenticated NOLOGIN NOINHERIT;
CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;

CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text);

-- Supabase's definition of auth.uid()
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE TABLE public.tenants (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text);
CREATE TABLE public.user_profiles (id uuid PRIMARY KEY REFERENCES auth.users(id), active_tenant_id uuid);
CREATE TABLE public.tenant_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  role varchar(20) NOT NULL DEFAULT 'member'
    CHECK (role IN ('owner', 'admin', 'manager', 'member', 'viewer', 'agent')),
  status varchar(20) NOT NULL DEFAULT 'active',
  joined_at timestamptz DEFAULT now()
);

-- Migration 414, verbatim
CREATE OR REPLACE FUNCTION public.get_user_tenant_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.tenant_id
    FROM public.tenant_members m
    LEFT JOIN public.user_profiles p ON p.id = m.user_id
   WHERE m.user_id = auth.uid()
     AND m.status = 'active'
   ORDER BY (m.tenant_id IS NOT DISTINCT FROM p.active_tenant_id) DESC,
            m.joined_at ASC NULLS LAST,
            m.tenant_id ASC
   LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id() TO authenticated;

-- Migration 030
CREATE OR REPLACE FUNCTION public.user_has_role(required_roles text[])
RETURNS boolean AS $$
DECLARE v_user_role text;
BEGIN
  SELECT role INTO v_user_role FROM public.tenant_members
   WHERE user_id = auth.uid() AND tenant_id = public.get_user_tenant_id() LIMIT 1;
  IF NOT FOUND THEN RETURN false; END IF;
  RETURN v_user_role = ANY(required_roles);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
GRANT EXECUTE ON FUNCTION public.user_has_role(text[]) TO authenticated;

-- A company-scoped table with Autoura's clients policies
CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  name text
);
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients TO authenticated;
CREATE POLICY "Users can view clients" ON public.clients FOR SELECT USING (tenant_id = get_user_tenant_id());
CREATE POLICY "Users can create clients" ON public.clients FOR INSERT WITH CHECK (tenant_id = get_user_tenant_id());
CREATE POLICY "Users can update clients" ON public.clients FOR UPDATE USING (tenant_id = get_user_tenant_id());
CREATE POLICY "Managers can delete clients" ON public.clients FOR DELETE
  USING (tenant_id = get_user_tenant_id() AND user_has_role(ARRAY['owner','admin','manager']));

-- The proposed login role: no privileges of its own, may only SET ROLE authenticated
CREATE ROLE autoura_agent_api LOGIN NOINHERIT PASSWORD 'phase0-local-only';
GRANT authenticated TO autoura_agent_api WITH INHERIT FALSE, SET TRUE;

-- Two companies, one agent each, and rows in both
INSERT INTO public.tenants (id, name) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Company A'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'Company B');
INSERT INTO auth.users (id, email) VALUES
  ('a0000000-0000-0000-0000-0000000000a1', 'agent-a@agents.invalid'),
  ('b0000000-0000-0000-0000-0000000000b1', 'agent-b@agents.invalid');
INSERT INTO public.tenant_members (tenant_id, user_id, role) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000000a1', 'agent'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000000b1', 'agent');
INSERT INTO public.clients (tenant_id, name) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'A client 1'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'A client 2'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'B client 1');
