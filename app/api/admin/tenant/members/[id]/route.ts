import { checkRoleChange, checkActiveChange } from '@/lib/member-role'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { logActivity } from '@/lib/billing-middleware'

/**
 * PATCH /api/admin/tenant/members/[id]
 * Update a team member's role
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }

    const { supabase, tenant_id, user } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: 'Authentication failed' },
        { status: 401 }
      )
    }
    if (!supabase || !user) {
      return NextResponse.json(
        { success: false, error: 'Authentication failed' },
        { status: 401 }
      )
    }
    const { id } = await params

    // Check if user has admin access
    const { data: currentMember } = await supabase
      .from('tenant_members')
      .select('role')
      .eq('tenant_id', tenant_id)
      .eq('user_id', user.id)
      .single()

    if (!currentMember || !['owner', 'admin'].includes(currentMember.role)) {
      return NextResponse.json({
        success: false,
        error: 'Only owners and admins can update team members'
      }, { status: 403 })
    }

    const body = await request.json()
    const { role } = body

    if (!role || !['owner', 'admin', 'manager', 'member', 'viewer'].includes(role)) {
      return NextResponse.json({
        success: false,
        error: 'Invalid role. Must be one of: owner, admin, manager, member, viewer'
      }, { status: 400 })
    }

    // Get the member being updated
    const { data: targetMember, error: fetchError } = await supabase
      .from('tenant_members')
      .select('*')
      .eq('id', id)
      .eq('tenant_id', tenant_id)
      .single()

    if (fetchError || !targetMember) {
      return NextResponse.json({
        success: false,
        error: 'Team member not found'
      }, { status: 404 })
    }

    // The same rules as User Management (lib/member-role): only an owner
    // assigns or changes the owner role — an admin could demote the owner
    // here, since only ASSIGNING the owner role was checked — and nobody
    // changes their own.
    const check = checkRoleChange({
      callerId: user.id,
      callerRole: currentMember.role,
      targetId: (targetMember as { user_id: string }).user_id,
      targetRole: (targetMember as { role?: string | null }).role,
      newRole: role,
    })
    if (!check.ok) {
      return NextResponse.json({ success: false, error: check.error }, { status: check.status })
    }

    const old_role = (targetMember as any).role

    // Update the role
    const { data: updatedMember, error: updateError } = await supabase
      .from('tenant_members')
      .update({ role })
      .eq('id', id)
      .select()
      .single()

    if (updateError) throw updateError

    // Log activity
    await logActivity(
      tenant_id,
      user.id,
      'team.member_role_changed',
      {
        resourceType: 'tenant_member',
        resourceId: id,
        details: {
          member_id: (targetMember as any).user_id,
          old_role,
          new_role: role
        }
      }
    )

    return NextResponse.json({
      success: true,
      member: updatedMember,
      message: 'Team member role updated successfully'
    })
  } catch (error: any) {
    console.error('Error updating team member:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/admin/tenant/members/[id]
 * Remove a team member from the tenant
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }

    const { supabase, tenant_id, user } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: 'Authentication failed' },
        { status: 401 }
      )
    }
    if (!supabase || !user) {
      return NextResponse.json(
        { success: false, error: 'Authentication failed' },
        { status: 401 }
      )
    }
    const { id } = await params

    // The membership being removed, then the shared step
    // (lib/members/remove-member.ts), which Settings › Team uses too.
    const { data: targetMember } = await supabase
      .from('tenant_members')
      .select('user_id, role')
      .eq('id', id)
      .eq('tenant_id', tenant_id)
      .maybeSingle()
    if (!targetMember) {
      return NextResponse.json({ success: false, error: 'Team member not found' }, { status: 404 })
    }
    const { removeMember } = await import('@/lib/members/remove-member')
    const { createAdminClient } = await import('@/lib/supabase-server')
    type MemberDb = import('@/lib/members/remove-member').MemberDb
    const result = await removeMember({
      db: supabase as unknown as MemberDb,
      admin: createAdminClient() as unknown as MemberDb,
      tenantId: tenant_id!,
      callerId: user.id,
      callerRole: authResult.role,
      targetUserId: (targetMember as { user_id: string }).user_id,
    })
    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    }

    // Log activity
    await logActivity(
      tenant_id,
      user.id,
      'team.member_removed',
      {
        resourceType: 'tenant_member',
        resourceId: id,
        details: {
          member_id: (targetMember as any).user_id,
          member_role: (targetMember as any).role
        }
      }
    )

    return NextResponse.json({
      success: true,
      message: 'Team member removed successfully'
    })
  } catch (error: any) {
    console.error('Error removing team member:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}
