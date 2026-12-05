// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { conversationMessages } from '@/lib/agents/messages'

/** The conversation's WhatsApp and email messages, newest first (?before=<ISO time>&limit=). */
export const GET = v1<{ id: string }>('messages:read', (tx, ctx, req, { id }) => conversationMessages(tx, ctx, id, new URL(req.url)))
