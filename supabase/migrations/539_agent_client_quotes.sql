-- ============================================================================
-- 539 — An AI agent can save a draft CLIENT quote for an enquiry
-- ============================================================================
-- docs/plans/ENQUIRY-AGENT.md, stage B. Until now an agent's quote (484) went
-- to the partner book. For a direct customer it is a client quote with its
-- trip, on the customer's sales card. Like b2b_quotes, the quote keeps which
-- agent made it and its name, also after the agent is removed.
-- ============================================================================

BEGIN;

ALTER TABLE public.b2c_quotes ADD COLUMN IF NOT EXISTS agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL;
ALTER TABLE public.b2c_quotes ADD COLUMN IF NOT EXISTS agent_name TEXT;
CREATE INDEX IF NOT EXISTS b2c_quotes_agent_id ON public.b2c_quotes (agent_id) WHERE agent_id IS NOT NULL;

COMMIT;
