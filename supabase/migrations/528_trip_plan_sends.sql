-- ============================================
-- 528 — Sending a trip plan, and the customer's answer
-- ============================================
-- docs/plans/TRIP-PLAN-FIRST.md, stage B. Each sending is kept with a copy of
-- the plan as it was sent (snapshot), so what the customer saw stays readable
-- after the plan changes. The page link (/p/<token>) has the quote link's
-- security shape: a 192-bit token made in code, one live link per plan (a new
-- sending closes the one before), anything unknown or closed is a 404.
-- The customer answers on the page: "This works for us" or "I'd like
-- changes", with a note.

ALTER TABLE public.trip_plans DROP CONSTRAINT IF EXISTS trip_plans_status_check;
ALTER TABLE public.trip_plans ADD CONSTRAINT trip_plans_status_check
  CHECK (status IN ('draft', 'sent', 'changes', 'agreed', 'priced', 'archived'));

CREATE TABLE IF NOT EXISTS public.trip_plan_sends (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_id          uuid NOT NULL REFERENCES public.trip_plans(id) ON DELETE CASCADE,
  token            text NOT NULL UNIQUE CHECK (token ~ '^[A-Za-z0-9_-]{32}$'),
  snapshot         jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  channel          text NOT NULL CHECK (channel IN ('whatsapp', 'email', 'link')),
  parts            text NOT NULL CHECK (parts IN ('page', 'pdf', 'both')),
  recipient        text,
  message          text,
  sent_by          uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  expires_at       timestamptz NOT NULL,
  revoked_at       timestamptz,
  view_count       integer NOT NULL DEFAULT 0,
  first_viewed_at  timestamptz,
  last_viewed_at   timestamptz,
  answer           text CHECK (answer IS NULL OR answer IN ('agreed', 'changes')),
  answer_note      text CHECK (answer_note IS NULL OR char_length(answer_note) <= 4000),
  answer_name      text CHECK (answer_name IS NULL OR char_length(answer_name) <= 200),
  answered_at      timestamptz
);

CREATE INDEX IF NOT EXISTS trip_plan_sends_plan_idx ON public.trip_plan_sends (plan_id, created_at DESC);
CREATE INDEX IF NOT EXISTS trip_plan_sends_tenant_idx ON public.trip_plan_sends (tenant_id, created_at DESC);

ALTER TABLE public.trip_plan_sends ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS trip_plan_sends_tenant_read ON public.trip_plan_sends;
CREATE POLICY trip_plan_sends_tenant_read ON public.trip_plan_sends
  FOR SELECT TO authenticated USING (tenant_id = public.get_user_tenant_id());

DROP POLICY IF EXISTS trip_plan_sends_service_role ON public.trip_plan_sends;
CREATE POLICY trip_plan_sends_service_role ON public.trip_plan_sends
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- The customer's page reads through the service role on the server; staff
-- write through the API. No browser writes, and nothing for anon.
REVOKE INSERT, UPDATE, DELETE ON public.trip_plan_sends FROM authenticated;
REVOKE ALL ON public.trip_plan_sends FROM anon;
