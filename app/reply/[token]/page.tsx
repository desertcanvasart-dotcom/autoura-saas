import { notFound } from 'next/navigation'
import { adminDb } from '@/lib/supabase-server'
import { toSupplierView } from '@/lib/supplier-reply-link'
import { resolveReplyLink } from '@/lib/supplier-link-lookup'
import ReplyButtons from './ReplyButtons'
import LinkLanguage from '@/components/i18n/LinkLanguage'
import Say from '@/components/i18n/Say'
import { msg } from '@/lib/i18n/core'
import { serverWords } from '@/lib/i18n/server'

// The supplier's reply page: no login, the token is the credential
// (middleware opens the path; this page 404s anything that does not resolve
// to a live link). Everything rendered goes through toSupplierView — the
// supplier sees the service they are asked for and nothing else of the trip.

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }> }

export async function generateMetadata({ searchParams }: Props) {
  const { t } = await serverWords((await searchParams).lang)
  return { title: t('Booking request'), robots: { index: false } }
}

export default async function ReplyPage({ params }: Props) {
  const { token } = await params
  const db = adminDb()
  const link = await resolveReplyLink(db, token)
  if (!link) notFound()

  const [{ data: line }, { data: booking }, { data: tenant }] = await Promise.all([
    db.from('booking_supplier_status')
      .select('status, supplier_type, supplier_name, service_description, service_date, service_time, pickup_location, dropoff_location, pax, reply_deadline, assigned_vehicle_plate, assigned_guide_name, assigned_guide_phone, driver_note')
      .eq('id', link.service_booking_id).eq('tenant_id', link.tenant_id).maybeSingle(),
    db.from('bookings').select('itinerary_id').eq('id', link.booking_id).eq('tenant_id', link.tenant_id).maybeSingle(),
    db.from('tenants').select('company_name').eq('id', link.tenant_id).maybeSingle(),
  ])
  if (!line) notFound()
  const { data: itinerary } = booking?.itinerary_id
    ? await db.from('itineraries').select('client_name').eq('id', booking.itinerary_id).maybeSingle()
    : { data: null }

  // Best-effort: the office can see the link was opened.
  void db.from('service_booking_links').update({ last_opened_at: new Date().toISOString() }).eq('id', link.id)
    .then(({ error }) => { if (error) console.error('[reply page] opened stamp:', error.message) })

  const view = toSupplierView(
    (tenant ?? {}) as Record<string, unknown>,
    (itinerary ?? {}) as Record<string, unknown>,
    line as Record<string, unknown>,
  )
  const days = view.serviceDate
    ? { day: { value: `${view.serviceDate}T00:00:00Z`, options: { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' } as const } }
    : null

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="bg-gray-900 text-white px-5 py-6">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs uppercase tracking-widest text-gray-400"><Say text={msg('Booking request from {name}')} vars={{ name: view.operatorName }} /></p>
          <LinkLanguage dark />
        </div>
        <h1 className="text-xl font-semibold mt-1 text-white"><Say text={view.service} /></h1>
        {view.supplierName && <p className="text-sm text-gray-300 mt-1"><Say text={msg('For {name}')} vars={{ name: view.supplierName }} /></p>}
      </header>
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <dl className="bg-white rounded-xl border border-gray-200 p-4 text-sm grid grid-cols-[auto,1fr] gap-x-4 gap-y-2">
          {days && <><dt className="text-gray-500"><Say text={msg('Date')} /></dt><dd className="text-gray-900"><Say text={view.serviceTime ? msg('{day} at {time}') : '{day}'} days={days} vars={view.serviceTime ? { time: view.serviceTime } : undefined} /></dd></>}
          {view.pickup && <><dt className="text-gray-500"><Say text={msg('Pickup')} /></dt><dd className="text-gray-900">{view.pickup}</dd></>}
          {view.dropoff && <><dt className="text-gray-500"><Say text={msg('Drop-off')} /></dt><dd className="text-gray-900">{view.dropoff}</dd></>}
          {view.guests && <><dt className="text-gray-500"><Say text={msg('Guests')} /></dt><dd className="text-gray-900">{view.guests}</dd></>}
          {view.clientName && <><dt className="text-gray-500"><Say text={msg('Client')} /></dt><dd className="text-gray-900">{view.clientName}</dd></>}
        </dl>
        <ReplyButtons token={token} view={view} />
      </div>
    </main>
  )
}
