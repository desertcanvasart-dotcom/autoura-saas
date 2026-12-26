-- ============================================================================
-- 549 — WhatsApp on the shared number: never guess the company
-- ============================================================================
-- Conversational CRM, phase 0 (docs/audits/conversational-crm-audit.md, X1).
--
-- A message to the platform's SHARED number was filed under whichever company
-- had most recently spoken to that phone. A phone two companies had written to
-- went to the wrong one half the time; a phone nobody knew was dropped.
--
-- Now (app/api/whatsapp/webhook, lib/whatsapp-shared-routing.ts):
--   * a message to a company's OWN number is that company's, as before;
--   * on the shared number it is filed only when EXACTLY ONE company has ever
--     had a conversation with that phone;
--   * otherwise it is kept in whatsapp_held_messages until someone at Autoura
--     says whose it is. Nothing is dropped and nothing is guessed.
--
-- whatsapp_held_messages
--   One row per held message. NO tenant_id: it belongs to no company yet.
--   RLS is on with NO policy, and anon/authenticated hold no grant: only the
--   service role reads it, behind requireSuperAdmin
--   (app/api/super-admin/whatsapp-held).
--     reason                 — 'no_company' | 'several_companies'
--     candidate_tenant_ids   — the companies that had a conversation with the
--                              phone when it arrived (empty for no_company)
--     assigned_*             — who gave it to which company, and when
--     assigned_conversation_id — where it was filed
--
-- tenants.whatsapp_shared_number
--   Whether the company may SEND from the shared number. The shared number is
--   being retired (owner, 2026-12-26: every company gets its own number), so
--   no new company is switched on: the default is false and no screen or API
--   sets it. Companies without their own number that have already used
--   WhatsApp keep working (set true below), until each gets its own number.
--
-- Idempotent: safe to re-run. The backfill only ever turns the flag ON for a
-- company with no own number and existing WhatsApp history; re-running it
-- after a company got its own number changes nothing for that company.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.whatsapp_held_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_sid TEXT NOT NULL,
  from_number TEXT NOT NULL,
  to_number TEXT,
  sender_name TEXT,
  message_body TEXT,
  media_url TEXT,
  media_storage_path TEXT,
  media_type TEXT,
  media_filename TEXT,
  reason TEXT NOT NULL CHECK (reason IN ('no_company', 'several_companies')),
  candidate_tenant_ids UUID[] NOT NULL DEFAULT '{}',
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  assigned_tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  assigned_by UUID,
  assigned_by_email TEXT,
  assigned_at TIMESTAMPTZ,
  assigned_conversation_id UUID REFERENCES public.whatsapp_conversations(id) ON DELETE SET NULL,
  CONSTRAINT whatsapp_held_messages_one_per_delivery UNIQUE (message_sid),
  -- Assigned means: to a company, by someone, at a time — all three or none.
  CONSTRAINT whatsapp_held_messages_assignment_whole CHECK (
    (assigned_at IS NULL AND assigned_by IS NULL AND assigned_by_email IS NULL AND assigned_tenant_id IS NULL AND assigned_conversation_id IS NULL)
    OR (assigned_at IS NOT NULL AND assigned_by IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS whatsapp_held_messages_waiting
  ON public.whatsapp_held_messages (received_at DESC) WHERE assigned_at IS NULL;
CREATE INDEX IF NOT EXISTS whatsapp_held_messages_by_sender
  ON public.whatsapp_held_messages (from_number);

COMMENT ON TABLE public.whatsapp_held_messages IS
  'WhatsApp messages to the shared number that no single company could be named for (549). '
  'Belongs to no company: service role only, shown to super admins, who assign each one.';
COMMENT ON COLUMN public.whatsapp_held_messages.candidate_tenant_ids IS
  'Companies that had a conversation with this phone when the message arrived.';
COMMENT ON COLUMN public.whatsapp_held_messages.assigned_by IS
  'The super admin (auth user id) who gave the message to assigned_tenant_id.';

ALTER TABLE public.whatsapp_held_messages ENABLE ROW LEVEL SECURITY;
-- No policy on purpose: nobody but the service role.
REVOKE ALL ON public.whatsapp_held_messages FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public.whatsapp_held_messages FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON public.whatsapp_held_messages FROM authenticated;
  END IF;
END $$;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS whatsapp_shared_number BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.tenants.whatsapp_shared_number IS
  'May this company send from the shared platform WhatsApp number (549)? '
  'True only for companies that already used it; never switched on for a new one.';

-- Companies already on the shared number keep it. Only ever turns it on.
UPDATE public.tenants t
SET whatsapp_shared_number = true
WHERE t.whatsapp_number IS NULL
  AND t.whatsapp_shared_number = false
  AND (
    EXISTS (SELECT 1 FROM public.whatsapp_conversations c WHERE c.tenant_id = t.id)
    OR EXISTS (SELECT 1 FROM public.whatsapp_messages m WHERE m.tenant_id = t.id)
    OR EXISTS (SELECT 1 FROM public.whatsapp_outbound o WHERE o.tenant_id = t.id)
  );

COMMIT;

NOTIFY pgrst, 'reload schema';
