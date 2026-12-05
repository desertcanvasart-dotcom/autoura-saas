-- ============================================================================
-- 493: a seat's backup person (docs/integrations/RUNNING-AGENTS.md, stage B,
-- decision 6). When the seat's AI agent hands a task back, the backup person
-- hears about it; with none, the company's owners and admins do.
-- ============================================================================

BEGIN;

ALTER TABLE public.seats ADD COLUMN IF NOT EXISTS backup_member_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.seats_backup_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.backup_member_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM team_members m WHERE m.id = NEW.backup_member_id AND m.tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'the backup person belongs to another company' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.seats_backup_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS seats_backup_guard ON public.seats;
CREATE TRIGGER seats_backup_guard BEFORE INSERT OR UPDATE OF backup_member_id, tenant_id ON public.seats
  FOR EACH ROW EXECUTE FUNCTION public.seats_backup_guard();

COMMIT;
