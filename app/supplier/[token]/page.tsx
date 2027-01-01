import { notFound } from 'next/navigation'
import { adminDb } from '@/lib/supabase-server'
import { resolvePortalLink } from '@/lib/supplier-link-lookup'
import { loadSupplierAgency } from '@/lib/supplier-page-data'
import SupplierAgencyView from '@/components/supplier/SupplierAgencyView'
import LinkLanguage from '@/components/i18n/LinkLanguage'
import Say from '@/components/i18n/Say'
import { msg } from '@/lib/i18n/core'
import { serverWords } from '@/lib/i18n/server'

// A supplier's own page from one agency (migration 449): no login, the token
// is the credential (middleware opens /supplier; this page 404s anything that
// does not resolve to an unrevoked link). What it shows is shared with the
// signed-in inbox (lib/supplier-page-data, components/supplier/SupplierAgencyView).

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }> }

export async function generateMetadata({ searchParams }: Props) {
  const { t } = await serverWords((await searchParams).lang)
  return { title: t('Your bookings'), robots: { index: false } }
}

export default async function SupplierPage({ params }: Props) {
  const { token } = await params
  const db = adminDb()
  const link = await resolvePortalLink(db, token)
  if (!link) notFound()

  const data = await loadSupplierAgency(db, link.tenant_id, link.supplier_id, new Date().toISOString().slice(0, 10))
  if (!data) notFound()

  void db.from('supplier_portal_links').update({ last_opened_at: new Date().toISOString() }).eq('id', link.id)
    .then(({ error }) => { if (error) console.error('[supplier page] opened stamp:', error.message) })

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="bg-gray-900 text-white px-5 py-6">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs uppercase tracking-widest text-gray-400"><Say text={msg('Bookings from {name}')} vars={{ name: data.operatorName }} /></p>
          <LinkLanguage dark />
        </div>
        <h1 className="text-xl font-semibold mt-1 text-white">{data.supplierName}</h1>
        <p className="text-sm text-gray-300 mt-1"><Say text={msg('Answer with one tap — no login. Keep this link: it is the same every time.')} /></p>
      </header>
      <div className="max-w-md mx-auto px-4 py-6">
        <SupplierAgencyView
          data={data}
          answerUrl={`/api/supplier-page/${token}/lines/{line}`}
          daysOffUrl={`/api/supplier-page/${token}/days-off`}
        />
        <p className="mt-8 text-xs text-gray-500"><Say text={msg('Work with several agencies on Autoura? {link} to see them all in one place.')} parts={{ link: <a href="/supplier-login" className="underline"><Say text={msg('Sign in')} /></a> }} /></p>
      </div>
    </main>
  )
}
