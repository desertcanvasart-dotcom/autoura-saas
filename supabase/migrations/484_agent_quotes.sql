-- ============================================================================
-- 484 — An AI agent can price a tour and save it as a draft quote
-- ============================================================================
-- POST /api/v1/quotes (permission quotes:create) prices one of the company's
-- tours through the app's own pricing engine and saves the result as a DRAFT
-- B2B quote. A person reviews it and sends it; an agent never sends (D6).
--
-- b2b_quotes.created_by points at auth.users with ON DELETE SET NULL, so it
-- would go blank when the agent is removed (its login is deleted). Like
-- communication_drafts (481), the quote also keeps the agent itself and its
-- name:
--   * agent_id   — the agent (agents rows stay after removal, 483)
--   * agent_name — its name when the quote was made
-- ============================================================================

BEGIN;

ALTER TABLE public.b2b_quotes ADD COLUMN IF NOT EXISTS agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL;
ALTER TABLE public.b2b_quotes ADD COLUMN IF NOT EXISTS agent_name TEXT;
CREATE INDEX IF NOT EXISTS b2b_quotes_agent_id ON public.b2b_quotes (agent_id) WHERE agent_id IS NOT NULL;

COMMIT;
