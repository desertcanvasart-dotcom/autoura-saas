-- ============================================================================
-- 571 — viewers do not read emails, chats or notes
-- ============================================================================
-- A viewer's screens have no inbox, but the row rules only ask which COMPANY
-- a row is in, so a viewer's login could read every email, WhatsApp chat,
-- website chat, trip message and customer note straight from the database.
--
-- Same shape as 569: one restrictive SELECT rule on each table that holds
-- them. It only takes away, and only from viewers: owners, admins, managers,
-- members and AI agents read exactly what they read before.
--
-- Row rules cannot hide one column, so customers, bookings and departures,
-- which carry the team's notes, are closed whole. The server gives a viewer's
-- dashboard, reports and calendar what they show of them.
--
-- DEPLOY THE APP FIRST, then apply this: with the old app, a viewer's
-- sidebar counts would come up empty.
--
-- Needs viewer_company_ids() from 569. Changes no row. Safe to re-run.
--
-- UNDO (reads go back to what they were):
--   DO $$ DECLARE r RECORD; BEGIN
--     FOR r IN SELECT tablename FROM pg_policies WHERE schemaname = 'public'
--              AND policyname = 'Viewers do not read messages or notes' LOOP
--       EXECUTE format('DROP POLICY %I ON public.%I', 'Viewers do not read messages or notes', r.tablename);
--     END LOOP;
--   END $$;
-- ============================================================================

BEGIN;

DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    -- Emails
    'email_conversations', 'email_messages',
    -- Chats (unified_messages is a view over these; conversation_activity
    -- follows whatsapp_conversations through its own rule)
    'unified_conversations', 'whatsapp_conversations', 'whatsapp_messages', 'whatsapp_outbound',
    'website_chats', 'website_chat_messages', 'trip_messages', 'copilot_auto_replies',
    -- What customers wrote or asked for, as the team works on it
    'communication_history', 'communication_inbox', 'communication_threads',
    'concierge_briefs', 'concierge_brief_revisions', 'conversation_requests',
    'publish_enquiries', 'request_cards', 'sales_cases',
    -- Notes, and the records that carry them
    'client_notes', 'client_followups', 'client_preferences', 'follow_ups',
    'clients', 'bookings', 'booking_change_requests', 'booking_flights', 'departure_bookings',
    'tour_departures', 'trip_events', 'trip_plan_sends'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE '571: no table %, skipped', t;
      CONTINUE;
    END IF;
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.' || t)) THEN
      RAISE WARNING '571: row security is off on %, so the rule there does nothing yet', t;
    END IF;
    EXECUTE format('DROP POLICY IF EXISTS "Viewers do not read messages or notes" ON public.%I', t);
    -- A row with no company counts as the current one's. Both look-ups run
    -- once per query, not once per row.
    EXECUTE format(
      'CREATE POLICY "Viewers do not read messages or notes" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated '
      'USING (NOT (coalesce(tenant_id, (SELECT public.get_user_tenant_id())) = ANY ((SELECT public.viewer_company_ids())::uuid[])))', t);
  END LOOP;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
