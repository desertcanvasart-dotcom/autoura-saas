-- ============================================================================
-- 482 — A client note keeps its author
-- ============================================================================
-- client_notes.created_by points at auth.users with ON DELETE SET NULL, so
-- removing an AI agent (whose auth user is deleted) wiped the author of every
-- note it wrote. People's notes never had an author at all: the browser
-- inserts them without created_by, and the client page printed the raw id.
--
-- Now the database records who wrote a note, and keeps their name:
--   * created_by_name — the author's name when the note was written: the
--     agent's name for an AI agent, else the person's full name (or email).
--     It survives the author being removed.
--   * On insert by a signed-in caller (a person, or an agent through
--     /api/v1), created_by is that caller, whatever the row said, and the
--     name is looked up. Server-side writers with no caller (the concierge,
--     website enquiries) keep what they send.
--   * On update by a signed-in caller, authorship cannot change (the id may
--     only be cleared, as the foreign key does when a login is deleted).
-- ============================================================================

BEGIN;

ALTER TABLE public.client_notes ADD COLUMN IF NOT EXISTS created_by_name TEXT;

CREATE OR REPLACE FUNCTION public.client_note_author_name(p_user UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(
    (SELECT nullif(trim(a.name), '') FROM agents a WHERE a.id = p_user),
    (SELECT coalesce(nullif(trim(p.full_name), ''), nullif(trim(p.email), '')) FROM user_profiles p WHERE p.id = p_user)
  )
$$;
REVOKE ALL ON FUNCTION public.client_note_author_name(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.client_notes_set_author()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_uid IS NOT NULL THEN
      NEW.created_by := v_uid;
      NEW.created_by_name := client_note_author_name(v_uid);
    ELSIF NEW.created_by IS NOT NULL AND NEW.created_by_name IS NULL THEN
      NEW.created_by_name := client_note_author_name(NEW.created_by);
    END IF;
  ELSIF v_uid IS NOT NULL THEN
    -- A signed-in edit keeps the author. created_by may still be cleared (the
    -- foreign key does that when the author's login is deleted); the name stays.
    IF NEW.created_by IS NOT NULL THEN NEW.created_by := OLD.created_by; END IF;
    NEW.created_by_name := OLD.created_by_name;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.client_notes_set_author() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS client_notes_set_author ON public.client_notes;
CREATE TRIGGER client_notes_set_author
  BEFORE INSERT OR UPDATE ON public.client_notes
  FOR EACH ROW EXECUTE FUNCTION public.client_notes_set_author();

-- The notes that already name an author (agents' notes so far).
UPDATE public.client_notes n
   SET created_by_name = public.client_note_author_name(n.created_by)
 WHERE n.created_by IS NOT NULL AND n.created_by_name IS NULL;

COMMIT;
