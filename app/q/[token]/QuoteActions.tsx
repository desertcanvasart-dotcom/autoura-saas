'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import s from '@/components/customer-page/customer-page.module.css'

/**
 * Accept, ask a question, download the PDF, or say "not for me". Accepting
 * only marks the quote accepted and tells the team (owner decision 2): no
 * booking and no payment are made here.
 */
export default function QuoteActions({
  token, version, canAccept, staff, firstName, askHref, pdfHref,
}: {
  token: string
  /** Which of the trip's versions this is, with its price; null when it is the only one. */
  version: string | null
  canAccept: boolean
  staff: boolean
  firstName: string | null
  askHref: string | null
  pdfHref: string | null
}) {
  const router = useRouter()
  const [open, setOpen] = useState<null | 'accept' | 'decline'>(null)
  const [name, setName] = useState(firstName ?? '')
  const [agree, setAgree] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const post = async (path: 'accept' | 'decline', body: Record<string, unknown>) => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/q/${token}/${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
      setOpen(null)
      router.refresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className={s.priceActions}>
        {canAccept && (
          <button type="button" className={s.button} onClick={() => setOpen('accept')}>Accept this quote</button>
        )}
        {askHref && <a className={s.buttonGhost} href={askHref}>Ask a question</a>}
        {pdfHref && <a className={s.linkArrow} href={pdfHref}>Download PDF</a>}
        {canAccept && (
          <button type="button" className={s.linkArrow} style={{ marginLeft: 'auto', opacity: 0.7 }} onClick={() => setOpen('decline')}>
            Not for me
          </button>
        )}
      </div>
      {staff && (
        <p className={`${s.small} ${s.muted}`} style={{ marginTop: 16 }}>
          Your customer sees an “Accept this quote” button here. It is hidden while you are signed in.
        </p>
      )}

      {open && (
        <div className={s.overlay} role="dialog" aria-modal="true" onClick={e => { if (e.target === e.currentTarget && !busy) setOpen(null) }}>
          <div className={s.dialog}>
            {open === 'accept' ? (
              <form onSubmit={e => { e.preventDefault(); void post('accept', { name, agree }) }}>
                <h2 className={s.h3}>Accept this quote</h2>
                {version && <p style={{ marginTop: 10, fontWeight: 600 }}>{version}</p>}
                <p className={s.small} style={{ marginTop: 10 }}>
                  We will confirm availability and send you the next steps. Nothing is charged now.{version ? ' The other versions will close.' : ''}
                </p>
                <label className={s.label} htmlFor="accept-name">Your name</label>
                <input id="accept-name" className={s.input} value={name} onChange={e => setName(e.target.value)} maxLength={120} required autoComplete="name" />
                <label className={s.check}>
                  <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} required />
                  <span>I have read the quote and want to go ahead with this trip.</span>
                </label>
                {error && <p className={s.error}>{error}</p>}
                <div className={s.priceActions}>
                  <button type="submit" className={s.button} disabled={busy || !agree || !name.trim()}>{busy ? 'Sending…' : 'Confirm'}</button>
                  <button type="button" className={s.buttonGhost} onClick={() => setOpen(null)} disabled={busy}>Cancel</button>
                </div>
              </form>
            ) : (
              <form onSubmit={e => { e.preventDefault(); void post('decline', { reason }) }}>
                <h2 className={s.h3}>Not quite right?</h2>
                {version && <p className={s.small} style={{ marginTop: 10 }}>This is your answer for “{version}” only. The other versions stay open.</p>}
                <p className={s.small} style={{ marginTop: 10 }}>
                  Tell us what you would change — dates, budget, the places you visit — and we will come back with a new plan.
                </p>
                <label className={s.label} htmlFor="decline-reason">What should we change? (optional)</label>
                <textarea id="decline-reason" className={s.input} rows={4} value={reason} onChange={e => setReason(e.target.value)} maxLength={1000} />
                {error && <p className={s.error}>{error}</p>}
                <div className={s.priceActions}>
                  <button type="submit" className={s.button} disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
                  <button type="button" className={s.buttonGhost} onClick={() => setOpen(null)} disabled={busy}>Cancel</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
