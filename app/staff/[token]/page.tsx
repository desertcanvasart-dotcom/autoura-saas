import { notFound } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase-server'
import { isValidStaffToken, toStaffView } from '@/lib/staff-link'
import TapButtons from './TapButtons'
import LinkLanguage from '@/components/i18n/LinkLanguage'
import Say from '@/components/i18n/Say'
import { msg } from '@/lib/i18n/core'

// The tap-link page: no login, the token is the credential (middleware opens
// the path; this page 404s anything that does not resolve to an active link
// on a live assignment). Everything rendered goes through toStaffView — the
// holder of a link sees their own assignment and nothing else.

export const dynamic = 'force-dynamic'
// Private link: never in a search engine (lib/seo/token-links.js sends the header too).
export const metadata = { robots: { index: false, follow: false } }

export default async function StaffPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!isValidStaffToken(token)) notFound()

  const supabase = createAdminClient()
  const { data: link } = await supabase
    .from('staff_links')
    .select('tenant_id, itinerary_id, itinerary_resource_id')
    .eq('token', token)
    .is('revoked_at', null)
    .maybeSingle()
  if (!link) notFound()

  const [{ data: resource }, { data: itinerary }, { data: tenant }, { data: events }] = await Promise.all([
    supabase
      .from('itinerary_resources')
      .select('resource_name, start_date, end_date, status')
      .eq('id', link.itinerary_resource_id)
      .maybeSingle(),
    supabase
      .from('itineraries')
      .select('trip_name, start_date, end_date')
      .eq('id', link.itinerary_id)
      .maybeSingle(),
    supabase
      .from('tenants')
      .select('company_name')
      .eq('id', link.tenant_id)
      .maybeSingle(),
    supabase
      .from('trip_events')
      .select('event_kind, occurred_at')
      .eq('itinerary_resource_id', link.itinerary_resource_id)
      .order('occurred_at', { ascending: false })
      .limit(15),
  ])
  if (!resource || resource.status === 'cancelled' || !itinerary) notFound()

  const view = toStaffView(
    (tenant ?? {}) as Record<string, unknown>,
    itinerary as Record<string, unknown>,
    resource as Record<string, unknown>,
    (events ?? []) as Array<Record<string, unknown>>
  )

  const from = view.assignmentStart
  const to = view.assignmentEnd && view.assignmentEnd !== from ? view.assignmentEnd : null
  const day = (value: string) => ({ value, options: { day: 'numeric', month: 'short' } as const })

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="bg-gray-900 text-white px-5 py-6">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs uppercase tracking-widest text-gray-400">{view.operatorName}</p>
          <LinkLanguage dark />
        </div>
        <h1 className="text-xl font-semibold mt-1 text-white">{view.tripTitle}</h1>
        <p className="text-sm text-gray-300 mt-1">
          {from && to ? <Say text={msg('Hi {name} — your dates: {from} – {to}')} vars={{ name: view.memberName }} days={{ from: day(from), to: day(to) }} />
            : from ? <Say text={msg('Hi {name} — your dates: {from}')} vars={{ name: view.memberName }} days={{ from: day(from) }} />
            : <Say text={msg('Hi {name}')} vars={{ name: view.memberName }} />}
        </p>
      </header>
      <div className="max-w-md mx-auto px-4 py-6">
        <TapButtons token={token} initialEvents={view.events} />
      </div>
    </main>
  )
}
