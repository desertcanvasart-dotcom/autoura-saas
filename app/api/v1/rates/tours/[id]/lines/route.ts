// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { tourRateLines } from '@/lib/agents/rate-lines'

/** A tour's lines at the stored rates, before any margin. Also needs rates:cost:read (checked inside). */
export const GET = v1<{ id: string }>('rates:read', (tx, ctx, req, { id }) => tourRateLines(tx, ctx, id, new URL(req.url).searchParams))
