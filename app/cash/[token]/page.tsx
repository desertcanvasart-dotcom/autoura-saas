import { notFound } from 'next/navigation'
import { adminDb } from '@/lib/supabase-server'
import { cashOfLink, holderView } from '@/lib/trip-cash-link'
import CashForm from './CashForm'

// ============================================
// /cash/<token> — a trip cash holder's own page (docs/plans/TRIP-CASH.md, B)
// ============================================
// No login: the token is the credential (migration 546). The guide, a
// representative or the driver sees their own cash on this trip and adds
// what they paid, with a photo of the receipt. It waits for the office.

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Trip cash', robots: { index: false, follow: false } }

export default async function CashPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const db = adminDb()
  const cash = await cashOfLink(db, token)
  if (!cash) notFound()
  const view = await holderView(db, cash)
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
  return <CashForm token={token} view={view} today={today} />
}
