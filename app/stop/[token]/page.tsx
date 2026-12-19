import { notFound, redirect } from 'next/navigation'
import { adminDb } from '@/lib/supabase-server'
import { clientOfStopToken } from '@/lib/past-clients-link'

// ============================================
// /stop/<token> — "Don't write to me again about new trips"
// ============================================
// docs/plans/PAST-CLIENT-AGENT.md. Opening the page changes nothing (mail
// scanners open links); the button does. The client is marked Don't contact
// again; the company sees it on the client and on Past clients.

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Stop these emails', robots: { index: false, follow: false } }

async function load(token: string) {
  const id = clientOfStopToken(token)
  if (!id) return null
  const { data } = await adminDb().from('clients').select('id, tenant_id, first_name, do_not_contact').eq('id', id).maybeSingle()
  if (!data) return null
  const { data: tenant } = await adminDb().from('tenants').select('company_name').eq('id', data.tenant_id as string).maybeSingle()
  return { id: data.id as string, tenantId: data.tenant_id as string, name: (data.first_name as string | null) ?? null, stopped: data.do_not_contact === true, company: (tenant?.company_name as string | null) ?? 'us' }
}

async function stop(formData: FormData) {
  'use server'
  const token = String(formData.get('token') ?? '')
  const c = await load(token)
  if (!c || c.stopped) redirect(`/stop/${encodeURIComponent(token)}`)
  const now = new Date().toISOString()
  await adminDb().from('clients').update({ do_not_contact: true, do_not_contact_at: now, updated_at: now }).eq('id', c.id).eq('tenant_id', c.tenantId)
  redirect(`/stop/${encodeURIComponent(token)}`)
}

export default async function StopPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const c = await load(token)
  if (!c) notFound()
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-xl border border-gray-200 bg-white p-6 text-center space-y-4">
        {c.stopped ? (
          <>
            <h1 className="text-lg font-semibold text-gray-900">Done</h1>
            <p className="text-sm text-gray-700">{c.company} will not write to you again about new trips.</p>
          </>
        ) : (
          <>
            <h1 className="text-lg font-semibold text-gray-900">{c.name ? `${c.name}, stop` : 'Stop'} emails about new trips?</h1>
            <p className="text-sm text-gray-700">{c.company} will not write to you again with ideas for a new trip. Anything about a trip you book stays as it is.</p>
            <form action={stop}>
              <input type="hidden" name="token" value={token} />
              <button type="submit" className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white">Yes, stop these emails</button>
            </form>
          </>
        )}
      </div>
    </main>
  )
}
