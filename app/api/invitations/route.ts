import { isUiLanguage, msg, type UiLanguage } from '@/lib/i18n/core'
import { serverWords } from '@/lib/i18n/server'
import { gateStructural } from '@/lib/usage-enforcement'
import { NextRequest, NextResponse } from 'next/server'
import { sendMail } from '@/lib/email-send'
import crypto from 'crypto'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { getRateLimitIdentifier, rateLimitResponse } from '@/lib/rate-limit'
import { checkSharedRateLimit } from '@/lib/rate-limit-shared'

// Role hierarchy for invitation gating. An inviter may only assign roles
// strictly below their own rank, so no invitation can escalate privileges
// (in particular, a second owner can never be created via this API).
const ROLE_RANK: Record<string, number> = {
  owner: 5,
  admin: 4,
  manager: 3,
  member: 2,
  viewer: 1,
}

// GET - List invitations for the caller's tenant (manager+)
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }

    if ((ROLE_RANK[authResult.role || ''] || 0) < ROLE_RANK.manager) {
      return NextResponse.json(
        { success: false, error: msg('Insufficient permissions') },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') // pending, accepted, expired, all

    // No PostgREST embed here on purpose. `inviter:user_profiles!invited_by`
    // needs a FOREIGN KEY between tenant_invitations.invited_by and
    // user_profiles.id for PostgREST to resolve the relationship, and that
    // constraint was never created: the request came back
    //   PGRST200 — "Could not find a relationship … using the hint
    //   'invited_by'"
    // so this route 500'd on EVERY call, in every tenant, since it was
    // written. The page swallowed the failure and rendered "No pending
    // invitations", which is how an invitation could be invisible in the list
    // and still block a re-invite as a duplicate.
    //
    // Migration 308 adds the constraint, but the join is fetched separately
    // regardless: a list of invitations must not stop working because of a
    // missing foreign key.
    const admin = createAdminClient() as any
    let query = admin
      .from('tenant_invitations')
      .select('*')
      .eq('tenant_id', authResult.tenant_id)
      .order('created_at', { ascending: false })

    if (status === 'pending') {
      query = query.is('accepted_at', null).gt('expires_at', new Date().toISOString())
    } else if (status === 'accepted') {
      query = query.not('accepted_at', 'is', null)
    } else if (status === 'expired') {
      query = query.is('accepted_at', null).lt('expires_at', new Date().toISOString())
    }

    const { data, error } = await query

    if (error) throw error

    const invitations = (data ?? []) as Array<Record<string, unknown>>
    const inviterIds = [...new Set(invitations.map((i) => i.invited_by).filter(Boolean))]
    let inviters: Record<string, unknown> = {}
    if (inviterIds.length > 0) {
      const { data: profiles } = await admin
        .from('user_profiles')
        .select('id, full_name, email')
        .in('id', inviterIds)
      inviters = Object.fromEntries(
        ((profiles ?? []) as Array<{ id: string }>).map((p) => [p.id, p])
      )
    }

    return NextResponse.json({
      success: true,
      // Never the token: whoever holds it can accept the invitation, and this
      // list is open to managers. A resend returns a fresh link instead.
      data: invitations.map(({ invitation_token: _token, ...i }) => ({
        ...i,
        inviter: i.invited_by ? inviters[i.invited_by as string] ?? null : null,
      })),
    })
  } catch (error) {
    console.error('Error fetching invitations:', error)
    return NextResponse.json(
      { success: false, error: msg('Failed to fetch invitations') },
      { status: 500 }
    )
  }
}

// POST - Create new invitation (manager+; invited role must rank below the inviter's)
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }

    const inviterRank = ROLE_RANK[authResult.role || ''] || 0
    if (inviterRank < ROLE_RANK.manager) {
      return NextResponse.json(
        { success: false, error: msg('Insufficient permissions') },
        { status: 403 }
      )
    }

    // The plan's seat limit — it was checked only on an older route nothing
    // calls, so a two-seat plan could invite any number of people.
    const seatGate = await gateStructural(authResult.supabase, authResult.tenant_id, 'seats', 'team members')
    if (!seatGate.ok) return seatGate.response!

    // Throttle invite creation per authenticated user (un-spoofable id).
    // Counted in the database: a deploy must not hand out a fresh allowance.
    const rl = await checkSharedRateLimit(getRateLimitIdentifier(request, authResult.user!.id), 'invitation')
    if (!rl.success) {
      return rateLimitResponse(rl)
    }

    const body = await request.json()
    const { email, role = 'member' } = body
    // tenant_id and invited_by always come from the session — never the body.
    const tenant_id = authResult.tenant_id
    const invited_by = authResult.user!.id
    // The invitee has not chosen a language yet: the email and the page its
    // link opens are in the inviter's.
    const own = authResult.user!.user_metadata?.ui_language
    const language: UiLanguage = isUiLanguage(own) ? own : 'en'
    const inLanguage = language === 'en' ? '' : `&lang=${language}`

    // Validate email
    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { success: false, error: msg('Valid email is required') },
        { status: 400 }
      )
    }

    // Validate role
    if (!(role in ROLE_RANK)) {
      return NextResponse.json(
        { success: false, error: msg('Invalid role') },
        { status: 400 }
      )
    }
    if (ROLE_RANK[role] >= inviterRank) {
      return NextResponse.json(
        { success: false, error: msg('You can only invite roles below your own') },
        { status: 403 }
      )
    }

    const supabase = createAdminClient()

    // Refuse only if they are already in THIS workspace.
    // user_profiles has no tenant_id — it is one global row per account for
    // the whole platform — so asking it "does this email exist?" asked whether
    // the person had ever signed up anywhere, and blocked every invitation to
    // anyone who already uses Autoura at another company. Membership is what
    // makes someone a colleague, and it lives in tenant_members.
    const { data: existingProfile } = await (supabase as any)
      .from('user_profiles')
      .select('id')
      .eq('email', email.toLowerCase())
      .maybeSingle()

    if (existingProfile) {
      const { data: existingMember } = await (supabase as any)
        .from('tenant_members')
        .select('id')
        .eq('tenant_id', tenant_id)
        .eq('user_id', existingProfile.id)
        .maybeSingle()

      if (existingMember) {
        return NextResponse.json(
          { success: false, error: msg('This person is already a member of this workspace') },
          { status: 400 }
        )
      }
    }

    // Check if there's already a pending invitation for this tenant
    const { data: existingInvitation } = await (supabase as any)
      .from('tenant_invitations')
      .select('id, role')
      .eq('tenant_id', tenant_id)
      .eq('email', email.toLowerCase())
      .is('accepted_at', null)
      .gt('expires_at', new Date().toISOString())
      // limit + maybeSingle: with two pending rows .single() errored, read as
      // "none", and let a third through.
      .limit(1)
      .maybeSingle()

    // Resend: the same invitation, a fresh link and seven more days. The page
    // deleted the invitation and created a new one without checking either —
    // a refused create (a role above yours, the rate limit) lost it silently.
    if (existingInvitation && body.resend === true) {
      if (existingInvitation.role !== role) {
        return NextResponse.json({ success: false, error: msg('Resend the invitation with its own role') }, { status: 400 })
      }
      const freshToken = crypto.randomBytes(32).toString('hex')
      const freshExpiry = new Date()
      freshExpiry.setDate(freshExpiry.getDate() + 7)
      const { error: resendError } = await (supabase as any)
        .from('tenant_invitations')
        .update({ invitation_token: freshToken, expires_at: freshExpiry.toISOString() })
        .eq('id', existingInvitation.id)
      if (resendError) throw resendError
      const resendUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://getautoura.net'}/invite/accept?token=${freshToken}${inLanguage}`
      let resent = true
      try { await sendInvitationEmail(email, role, resendUrl, await companyNameOf(supabase, tenant_id), language) } catch (err) { console.error('Failed to resend invitation email:', err); resent = false }
      return NextResponse.json({ success: true, emailSent: resent, inviteUrl: resendUrl })
    }

    if (existingInvitation) {
      return NextResponse.json(
        { success: false, error: msg('Pending invitation already exists for this email') },
        { status: 400 }
      )
    }

    // Generate secure token
    const token = crypto.randomBytes(32).toString('hex')

    // Set expiration to 7 days from now
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    // Create invitation
    const { data: invitation, error } = await (supabase as any)
      .from('tenant_invitations')
      .insert({
        tenant_id,
        email: email.toLowerCase(),
        role,
        invited_by,
        invitation_token: token,
        expires_at: expiresAt.toISOString()
      })
      .select()
      .single()

    if (error) throw error

    // Send invitation email
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://getautoura.net'
    const inviteUrl = `${baseUrl}/invite/accept?token=${token}${inLanguage}`

    let emailSent = true
    let emailError: string | null = null
    try {
      await sendInvitationEmail(email, role, inviteUrl, await companyNameOf(supabase, tenant_id), language)
    } catch (err: any) {
      console.error('Failed to send invitation email:', err)
      emailSent = false
      emailError = err?.message || 'Email could not be sent'
      // The invitation row is still valid and inviteUrl is returned, so the
      // inviter can share the link manually — but they are TOLD, rather than
      // believing an email went out that never did.
    }

    return NextResponse.json({
      success: true,
      data: invitation,
      emailSent,
      emailError,
      inviteUrl // Return URL in case email fails
    })
  } catch (error) {
    console.error('Error creating invitation:', error)
    return NextResponse.json(
      { success: false, error: msg('Failed to create invitation') },
      { status: 500 }
    )
  }
}

// NOTE: the accept handler moved to POST /api/invitations/accept (its own
// path so the middleware — which allowlists by PATH, not method — can let an
// unauthenticated invitee reach it without exposing the session-gated
// handlers here).

// DELETE - Cancel/delete invitation (manager+, own tenant only)
export async function DELETE(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }

    if ((ROLE_RANK[authResult.role || ''] || 0) < ROLE_RANK.manager) {
      return NextResponse.json(
        { success: false, error: msg('Insufficient permissions') },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { success: false, error: msg('Invitation ID is required') },
        { status: 400 }
      )
    }

    const { error } = await createAdminClient()
      .from('tenant_invitations')
      .delete()
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)

    if (error) throw error

    return NextResponse.json({
      success: true,
      message: 'Invitation cancelled'
    })
  } catch (error) {
    console.error('Error deleting invitation:', error)
    return NextResponse.json(
      { success: false, error: msg('Failed to delete invitation') },
      { status: 500 }
    )
  }
}

async function companyNameOf(db: ReturnType<typeof createAdminClient>, tenantId: string | null | undefined): Promise<string | null> {
  if (!tenantId) return null
  const { data } = await db.from('tenants').select('company_name').eq('id', tenantId).maybeSingle()
  return (data as { company_name?: string | null } | null)?.company_name ?? null
}

// Helper function to send invitation email
async function sendInvitationEmail(
  toEmail: string,
  role: string,
  inviteUrl: string,
  companyName: string | null,
  language: UiLanguage
) {
  const { t } = await serverWords(language)
  // The company's name, so the invitee knows who is asking (it said only
  // "join Autoura"). Escaped: it is the tenant's own text.
  const company = String(companyName || '').trim().replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string))
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://getautoura.net'

  const roleLabels: Record<string, string> = {
    owner: msg('Owner'),
    admin: msg('Administrator'),
    manager: msg('Manager'),
    member: msg('Member'),
    viewer: msg('Viewer')
  }
  const strong = (text: string) => `<strong>${text}</strong>`
  const roleName = t(roleLabels[role] || role)

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="${language}">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #f3f4f6;">
      <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background-color: white; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <!-- Header -->
          <div style="background-color: #647C47; padding: 32px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 600;">${t("You're Invited! 🎉")}</h1>
          </div>

          <!-- Content -->
          <div style="padding: 32px;">
            <p style="color: #374151; font-size: 16px; margin: 0 0 16px 0;">
              ${t("You've been invited to join {company} on Autoura as a {role}.", { company: strong(company || t('a team')), role: strong(roleName) })}
            </p>

            <p style="color: #6b7280; font-size: 14px; margin: 0 0 24px 0;">
              ${t('Autoura is a travel operations management platform that helps teams manage clients, itineraries, tasks, and more.')}
            </p>

            <div style="text-align: center; margin: 32px 0;">
              <a href="${inviteUrl}" style="display: inline-block; background-color: #647C47; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
                ${t('Accept Invitation')}
              </a>
            </div>

            <p style="color: #9ca3af; font-size: 12px; margin: 24px 0 0 0; text-align: center;">
              ${t('This invitation will expire in 7 days.')}
            </p>
          </div>

          <!-- Footer -->
          <div style="background-color: #f9fafb; padding: 16px 24px; border-top: 1px solid #e5e7eb;">
            <p style="color: #9ca3af; font-size: 11px; margin: 0; text-align: center;">
              ${t("If you didn't expect this invitation, you can safely ignore this email.")}
            </p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `

  // Sent directly through Resend, not via an HTTP hop to /api/gmail/send.
  // That route sends through a specific USER'S connected Gmail mailbox
  // (it requires userId and reads gmail_tokens) — wrong transport for
  // platform mail. It was also unreachable from here (not in the middleware
  // allowlist, so 401) and was being called with {to,subject,html} while it
  // requires {userId,to,subject,body}. Two failures stacked, both swallowed
  // by the caller's try/catch: no invitation email has ever been sent.
  const result = await sendMail({
    to: toEmail,
    subject: company ? t("You're invited to join {company} on Autoura", { company: String(companyName) }) : t("You're invited to join Autoura"),
    html: htmlContent,
  })

  if (!result.success) {
    throw new Error(result.error || 'Failed to send invitation email')
  }

  return result
}
