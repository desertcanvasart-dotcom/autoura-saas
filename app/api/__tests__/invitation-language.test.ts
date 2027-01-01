import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// A person being invited has no language of their own yet. The invitation is in
// the inviter's, its link opens the page in the same one, and the email that
// follows is in the language that page was read in.

type Mail = { to: string; subject: string; html: string }
const h = vi.hoisted(() => ({ mails: [] as unknown[], uiLanguage: undefined as string | undefined }))

vi.mock('@/lib/email-send', () => ({ sendMail: async (m: unknown) => { h.mails.push(m); return { success: true } } }))
vi.mock('@/lib/usage-enforcement', () => ({ gateStructural: async () => ({ ok: true }) }))
vi.mock('@/lib/rate-limit-shared', () => ({ checkSharedRateLimit: async () => ({ success: true }) }))
vi.mock('@/lib/supabase-server', () => {
  const answer = (table: string) => ({ data: table === 'tenants' ? { company_name: 'Viajes <Demo>' } : null, error: null })
  const from = (table: string) => {
    const q: Record<string, unknown> = {}
    for (const step of ['select', 'eq', 'is', 'gt', 'limit', 'insert', 'update']) q[step] = () => q
    q.maybeSingle = q.single = async () => answer(table)
    return q
  }
  return {
    createAdminClient: () => ({ from }),
    requireAuth: async () => ({ error: null, role: 'owner', tenant_id: 't1', supabase: {}, user: { id: 'u1', user_metadata: { ui_language: h.uiLanguage } } }),
  }
})

const { POST } = await import('@/app/api/invitations/route')
const { sendPasswordSetupEmail } = await import('@/lib/invitation-setup-email')
const mails = h.mails as Mail[]
const invite = async () => {
  const res = await POST(new NextRequest('http://localhost/api/invitations', { method: 'POST', body: JSON.stringify({ email: 'nueva@example.test', role: 'viewer' }) }))
  return res.json()
}
const admin = { auth: { admin: { generateLink: async () => ({ data: { properties: { action_link: 'https://x.test/?a=1&b=2' } }, error: null }) } } }

beforeEach(() => { mails.length = 0; h.uiLanguage = undefined })

describe('the invitation email', () => {
  it('is in English, with a plain link, unless the inviter uses another language', async () => {
    const out = await invite()
    expect(out.inviteUrl).not.toContain('lang=')
    expect(mails[0].subject).toBe("You're invited to join Viajes <Demo> on Autoura")
    expect(mails[0].html).toContain("You've been invited to join <strong>Viajes &lt;Demo&gt;</strong> on Autoura as a <strong>Viewer</strong>.")
  })

  it('follows the inviter, and so does the page its link opens', async () => {
    h.uiLanguage = 'es'
    const out = await invite()
    expect(out.inviteUrl).toMatch(/&lang=es$/)
    expect(mails[0].html).toContain(out.inviteUrl)
    expect(mails[0].subject).toBe('Te han invitado a unirte a Viajes <Demo> en Autoura')
    expect(mails[0].html).toContain('<strong>Viajes &lt;Demo&gt;</strong> en Autoura con el rol de <strong>Solo lectura</strong>')
  })

  it('ignores a language the app does not have', async () => {
    h.uiLanguage = '"><script>'
    expect((await invite()).inviteUrl).not.toContain('lang=')
  })
})

describe('the "set your password" email', () => {
  it('is in the language the invitation was read in', async () => {
    await sendPasswordSetupEmail(admin, 'nueva@example.test', 'Viajes <Demo>', 'es')
    await sendPasswordSetupEmail(admin, 'nueva@example.test', 'Viajes <Demo>')
    expect(mails[0].subject).toBe('Crea tu contraseña para unirte a Viajes <Demo> en Autoura')
    expect(mails[0].html).toContain('el equipo de <strong>Viajes &lt;Demo&gt;</strong> en Autoura')
    expect(mails[1].subject).toBe('Set your password to join Viajes <Demo> on Autoura')
    expect(mails[1].html).toContain("Your place on <strong>Viajes &lt;Demo&gt;</strong>'s team on Autoura is ready.")
    expect(mails[1].html).toContain('href="https://x.test/?a=1&amp;b=2"')
  })
})
