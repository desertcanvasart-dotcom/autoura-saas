import { msg } from '@/lib/i18n/core'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { NextRequest, NextResponse } from 'next/server'
import { createAuthenticatedClient, createAdminClient, requireAuth } from '@/lib/supabase-server'
import { gateRole } from '@/lib/api-role-gate'
import { isMine, mineFilter, parseDeliverables, type Me } from '@/lib/tasks/my-tasks'

/** The signed-in person's staff row and the seats they hold, or null. */
async function whoAmI(supabase: Awaited<ReturnType<typeof createAuthenticatedClient>>, userId: string, email: string | null): Promise<Me | null> {
  const { data: byUser } = await supabase.from('team_members').select('id').eq('user_id', userId).eq('is_active', true).limit(1).maybeSingle()
  let tm = byUser
  if (!tm && email) {
    const { data: byEmail } = await supabase.from('team_members').select('id').ilike('email', email).eq('is_active', true).limit(1).maybeSingle()
    tm = byEmail
  }
  if (!tm) return null
  const { data: seats } = await supabase.from('seats').select('id').eq('holder_member_id', tm.id)
  return { team_member_id: tm.id, seat_ids: (seats ?? []).map(s => s.id) }
}

export async function GET(request: NextRequest) {
  // Use authenticated client - RLS automatically filters by tenant_id
  const supabase = await createAuthenticatedClient()

  // Verify authentication
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({
      success: false,
      error: msg('Not authenticated')
    }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const priority = searchParams.get('priority')
    const assignedTo = searchParams.get('assignedTo')
    const dueDate = searchParams.get('dueDate')
    const includeArchived = searchParams.get('includeArchived') === 'true'
    // One itinerary's tasks (the itinerary page's Tasks card).
    const itineraryId = searchParams.get('itineraryId')
    // scope=mine: assigned to me, or nobody's task of a seat I hold (seats and tasks, stage C).
    const mineOnly = searchParams.get('scope') === 'mine'
    const me = await whoAmI(supabase, user.id, user.email ?? null)

    // Built per page (a PostgREST builder is single-use): every task, not the
    // first 1000 — auto-generated tasks reach that within a few dozen trips.
    const buildQuery = () => {
    let query = supabase
      .from('tasks')
      .select(`
        *,
        assigned_member:team_members!tasks_assigned_to_fkey(id, name, role, email)
      `)
      .order('created_at', { ascending: false })

    if (mineOnly) {
      // No staff row: nothing is "mine".
      query = me ? query.or(mineFilter(me)) : query.eq('id', '00000000-0000-0000-0000-000000000000')
    }

    // Filter by archived status - only show non-archived by default
    if (!includeArchived) {
      query = query.or('archived.eq.false,archived.is.null')
    }

    // Apply filters
    if (status) {
      query = query.eq('status', status)
    }

    if (priority) {
      query = query.eq('priority', priority)
    }

    if (assignedTo) {
      query = query.eq('assigned_to', assignedTo)
    }

    // Tasks point at what they are for through linked_type / linked_id
    // (the generator writes 'itinerary'); there is no itinerary_id column.
    if (itineraryId) {
      query = query.eq('linked_type', 'itinerary').eq('linked_id', itineraryId)
    }

    // Due date filters
    if (dueDate) {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const todayStr = today.toISOString().split('T')[0]

      if (dueDate === 'overdue') {
        query = query.lt('due_date', todayStr).neq('status', 'done')
      } else if (dueDate === 'today') {
        query = query.eq('due_date', todayStr)
      } else if (dueDate === 'week') {
        const weekEnd = new Date(today)
        weekEnd.setDate(weekEnd.getDate() + 7)
        const weekEndStr = weekEnd.toISOString().split('T')[0]
        query = query.gte('due_date', todayStr).lte('due_date', weekEndStr)
      } else if (dueDate === 'upcoming') {
        query = query.gte('due_date', todayStr)
      }
    }
    return query
    }

    const { data: tasks, error } = await fetchAllPages((from, to) => buildQuery().order('id', { ascending: true }).range(from, to))

    if (error) {
      console.error('Error fetching tasks:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    // Calculate summary from all tasks for accurate counts
    const { data: allTasks } = await fetchAllPages((from, to) => supabase
      .from('tasks')
      .select('id, status, priority, due_date, archived, assigned_to, assigned_agent_id, seat_id')
      .order('id', { ascending: true })
      .range(from, to))

    const today = new Date().toISOString().split('T')[0]
    const scoped = (allTasks || []).filter(t => !mineOnly || (me !== null && isMine(t, me)))
    const nonArchivedTasks = scoped.filter(t => !t.archived)
    const archivedCount = scoped.filter(t => t.archived).length

    const summary = {
      total: nonArchivedTasks.length,
      todo: nonArchivedTasks.filter(t => t.status === 'todo').length,
      in_progress: nonArchivedTasks.filter(t => t.status === 'in_progress').length,
      done: nonArchivedTasks.filter(t => t.status === 'done').length,
      overdue: nonArchivedTasks.filter(t => t.due_date && t.due_date < today && t.status !== 'done').length,
      due_today: nonArchivedTasks.filter(t => t.due_date === today).length,
      high_priority: nonArchivedTasks.filter(t => t.priority === 'high' || t.priority === 'urgent').length,
      archived: archivedCount
    }

    return NextResponse.json({
      success: true,
      data: await withAgentsAndQuotes(supabase, tasks || []),
      summary,
      me,
    })
  } catch (error) {
    console.error('Error in tasks GET:', error)
    return NextResponse.json({ success: false, error: msg('Internal server error') }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const roleGate = await gateRole('staff')
    if (roleGate) return roleGate
    // Authenticated client + tenant lookup - RLS filters by tenant_id
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({
        success: false,
        error: authResult.error
      }, { status: authResult.status })
    }
    const { supabase, tenant_id } = authResult

    const body = await request.json()

    const { data, error } = await supabase
      .from('tasks')
      .insert({
        tenant_id,
        title: body.title,
        description: body.description || null,
        due_date: body.due_date || null,
        priority: body.priority || 'medium',
        status: 'todo',
        assigned_to: body.assigned_to || null,
        linked_type: body.linked_type || null,
        linked_id: body.linked_id || null,
        notes: body.notes || null,
        archived: false,
        archived_at: null,
        // Who made it, so they hear when it is done (migration 418).
        created_by: authResult.user?.id ?? null,
      })
      .select(`
        *,
        assigned_member:team_members!tasks_assigned_to_fkey(id, name, role, email)
      `)
      .single()

    if (error) {
      console.error('Error creating task:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Error in tasks POST:', error)
    return NextResponse.json({ success: false, error: msg('Internal server error') }, { status: 500 })
  }
}
type TaskOut = Record<string, unknown> & { assigned_agent_id?: string | null; completed_by_agent_id?: string | null; seat_id?: string | null; deliverables?: unknown }

/**
 * Each task's seat (a second query, not an embed), its agents — closed to the
 * browser (479), so their names come through the service role, this company's
 * only — and which book a quote deliverable is in.
 */
async function withAgentsAndQuotes(supabase: Awaited<ReturnType<typeof createAuthenticatedClient>>, tasks: TaskOut[]): Promise<TaskOut[]> {
  const agentIds = [...new Set(tasks.flatMap(t => [t.assigned_agent_id, t.completed_by_agent_id]).filter((x): x is string => !!x))]
  const quoteIds = [...new Set(tasks.flatMap(t => parseDeliverables(t.deliverables).filter(d => d.type === 'quote').map(d => d.id)))]
  const seatIds = [...new Set(tasks.map(t => t.seat_id).filter((x): x is string => !!x))]
  const names = new Map<string, string>()
  const seatNames = new Map<string, string>()
  const b2b = new Set<string>()
  if (seatIds.length) {
    const { data } = await supabase.from('seats').select('id, name').in('id', seatIds)
    for (const x of data ?? []) seatNames.set(x.id, x.name)
  }
  if (agentIds.length) {
    const tenant = tasks.find(t => typeof t.tenant_id === 'string')?.tenant_id as string | undefined
    if (tenant) {
      const { data } = await createAdminClient().from('agents').select('id, name').eq('tenant_id', tenant).in('id', agentIds)
      for (const a of data ?? []) names.set(a.id, a.name)
    }
  }
  if (quoteIds.length) {
    const { data } = await supabase.from('b2b_quotes').select('id').in('id', quoteIds)
    for (const q of data ?? []) b2b.add(q.id)
  }
  const agent = (id: string | null | undefined) => (id ? { id, name: names.get(id) ?? 'AI agent' } : null)
  return tasks.map(t => ({
    ...t,
    seat: t.seat_id && seatNames.has(t.seat_id) ? { id: t.seat_id, name: seatNames.get(t.seat_id)! } : null,
    assigned_agent: agent(t.assigned_agent_id),
    completed_by_agent: agent(t.completed_by_agent_id),
    deliverables: parseDeliverables(t.deliverables).map(d => (d.type === 'quote' ? { ...d, quote_kind: b2b.has(d.id) ? 'b2b' : 'b2c' } : d)),
  }))
}
