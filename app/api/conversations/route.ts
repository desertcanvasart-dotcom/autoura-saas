import { orIlikeContains } from '@/lib/postgrest-search'
// app/api/conversations/route.ts
// Unified Conversations API - List and create conversations

import { NextRequest, NextResponse } from 'next/server'
import { createAuthenticatedClient } from '@/lib/supabase-server'
import { waitingSince } from '@/lib/email/automated-senders'
import { clampedIntParam, MAX_LIST_LIMIT } from '@/lib/http/list-params'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createAuthenticatedClient()
    const { searchParams } = new URL(request.url)

    // Query parameters
    const status = searchParams.get('status') || 'active'
    const search = searchParams.get('search')
    const assignedTo = searchParams.get('assigned_to')
    const channel = searchParams.get('channel') // 'whatsapp', 'email', 'all'
    const starred = searchParams.get('starred')
    // Clamped and NaN-safe (lib/http/list-params): an unbounded limit was cut
    // to 1000 rows by PostgREST while totalPages used the number asked for.
    const page = clampedIntParam(searchParams.get('page'), { fallback: 1, max: Number.MAX_SAFE_INTEGER })
    const limit = clampedIntParam(searchParams.get('limit'), { fallback: 50, max: MAX_LIST_LIMIT })
    const offset = (page - 1) * limit

    // Build query
    let query = supabase
      .from('unified_conversations')
      .select(`
        *,
        client:clients(id, full_name, email, phone, nationality),
        assigned_to:team_members(id, name, email)
      `, { count: 'exact' })

    // Filter by status
    if (status !== 'all') {
      query = query.eq('status', status)
    }

    // Only the conversations waiting on US: a customer wrote and nobody has
    // answered since (migration 366). This is not "unread" — a message someone
    // opened and did not answer is exactly the one that goes missing.
    if (searchParams.get('awaiting') === 'true') {
      query = query.not('awaiting_reply_since', 'is', null)
    }

    // Search by name, email, or phone
    if (search) {
      // Quoted (lib/postgrest-search), so a comma or bracket in the search is
      // text, not filter syntax that changes the query.
      const pattern = orIlikeContains(search)
      query = query.or(`contact_name.ilike.${pattern},contact_email.ilike.${pattern},contact_phone.ilike.${pattern}`)
    }

    // Filter by assignment
    if (assignedTo === 'me') {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        // Get team member ID for current user
        const { data: teamMember } = await supabase
          .from('team_members')
          .select('id')
          .eq('user_id', user.id)
          .single()

        if (teamMember) {
          query = query.eq('assigned_team_member_id', teamMember.id)
        }
      }
    } else if (assignedTo === 'unassigned') {
      query = query.is('assigned_team_member_id', null)
    } else if (assignedTo) {
      query = query.eq('assigned_team_member_id', assignedTo)
    }

    // Filter by channel
    if (channel === 'whatsapp') {
      query = query.not('whatsapp_conversation_id', 'is', null)
    } else if (channel === 'email') {
      query = query.is('whatsapp_conversation_id', null).not('contact_email', 'is', null)
    } else if (channel === 'website') {
      // Had a chat on the website with the concierge (migration 565).
      const { data: chats, error: chatsError } = await supabase.from('website_chats').select('unified_conversation_id')
        .not('unified_conversation_id', 'is', null).order('created_at', { ascending: false }).limit(300)
      if (chatsError) throw chatsError
      const ids = [...new Set((chats ?? []).map(c => c.unified_conversation_id as string))]
      if (ids.length === 0) {
        return NextResponse.json({ success: true, data: [], pagination: { page, limit, total: 0, totalPages: 0 } })
      }
      query = query.in('id', ids)
    } else if (channel === 'trip') {
      // Structural membership, like the other channel filters: HAS a trip
      // thread — not "the last message happened to be trip", which would
      // drop a conversation from this queue the moment a follow-up email
      // arrived. RLS scopes trip_messages to the tenant.
      const { data: tripConvs } = await supabase
        .from('trip_messages')
        .select('unified_conversation_id')
        .not('unified_conversation_id', 'is', null)
        .limit(2000)
      const ids = [...new Set((tripConvs ?? []).map(m => m.unified_conversation_id as string))]
      if (ids.length === 0) {
        return NextResponse.json({
          success: true,
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        })
      }
      query = query.in('id', ids)
    }

    // Filter by starred
    if (starred === 'true') {
      query = query.eq('is_starred', true)
    }

    // Order and paginate
    query = query
      .order('last_message_at', { ascending: false, nullsFirst: false })
      .range(offset, offset + limit - 1)

    const { data, error, count } = await query

    if (error) {
      console.error('Error fetching conversations:', error)
      throw error
    }

    // The database stamps awaiting_reply_since on ANY inbound message, robots
    // included. One place decides whether a human is waiting, so the badge and
    // the filter agree (lib/email/automated-senders).
    const rows = (data || []).map((c: any) => ({
      ...c,
      awaiting_reply_since: waitingSince(c.contact_email, c.awaiting_reply_since),
    }))
    const awaitingOnly = searchParams.get('awaiting') === 'true'
    const visible = awaitingOnly ? rows.filter(c => c.awaiting_reply_since) : rows
    // The robots dropped here were counted by the database. The waiting queue
    // is far smaller than one page, so subtracting this page's is exact.
    const total = Math.max(0, (count || 0) - (rows.length - visible.length))

    return NextResponse.json({
      success: true,
      data: visible,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
  } catch (error: any) {
    console.error('Conversations API error:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createAuthenticatedClient()
    const body = await request.json()

    const { contact_name, contact_email, contact_phone, client_id } = body

    if (!contact_email && !contact_phone) {
      return NextResponse.json(
        { success: false, error: 'Either email or phone is required' },
        { status: 400 }
      )
    }

    // Get tenant_id
    const { data: tenantData } = await supabase.rpc('get_user_tenant_id')
    const tenantId = tenantData

    if (!tenantId) {
      return NextResponse.json(
        { success: false, error: 'Tenant not found' },
        { status: 400 }
      )
    }

    // Use the database function to find or create
    const { data: conversationId, error: funcError } = await supabase.rpc(
      'find_or_create_unified_conversation',
      {
        p_tenant_id: tenantId,
        p_email: contact_email || null,
        p_phone: contact_phone || null,
        p_name: contact_name || null
      }
    )

    if (funcError) {
      console.error('Error creating conversation:', funcError)
      throw funcError
    }

    // Update with client_id if provided
    if (client_id) {
      await supabase
        .from('unified_conversations')
        .update({ client_id, updated_at: new Date().toISOString() })
        .eq('id', conversationId)
    }

    // Fetch the created/found conversation
    const { data: conversation, error: fetchError } = await supabase
      .from('unified_conversations')
      .select(`
        *,
        client:clients(id, full_name, email, phone),
        assigned_to:team_members(id, name, email)
      `)
      .eq('id', conversationId)
      .single()

    if (fetchError) throw fetchError

    return NextResponse.json({
      success: true,
      data: conversation
    })
  } catch (error: any) {
    console.error('Create conversation error:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}
