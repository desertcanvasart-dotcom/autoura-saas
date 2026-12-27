'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import s from '@/components/customer-page/customer-page.module.css'
import { actionWords, PAGE_WORDS_EN, type ActionWords } from '@/lib/customer-language/page-words'

const ENGLISH = actionWords(PAGE_WORDS_EN)

/**
 * Accept, ask a question, download the PDF, or say "not for me". Accepting
 * marks the quote accepted, makes the booking where the company has that on
 * (migration 563), and tells the team. No payment is taken here.
 */
export default function QuoteActions({
  token, version, canAccept, staff, firstName, askHref, pdfHref, w = ENGLISH,
}: {
  token: string
  /** Which of the trip's versions this is, with its price; null when it is the only one. */
  version: string | null
  canAccept: boolean
  staff: boolean
  firstName: string | null
  askHref: string | null
  pdfHref: string | null
  /** The page's language (lib/customer-language/page-words). */
  w?: ActionWords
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
      if (!res.ok) throw new Error(data.error || w.somethingWrong)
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
          <button type="button" className={s.button} onClick={() => setOpen('accept')}>{w.acceptQuote}</button>
        )}
        {askHref && <a className={s.buttonGhost} href={askHref}>{w.askQuestion}</a>}
        {pdfHref && <a className={s.linkArrow} href={pdfHref}>{w.downloadPdf}</a>}
        {canAccept && (
          <button type="button" className={s.linkArrow} style={{ marginLeft: 'auto', opacity: 0.7 }} onClick={() => setOpen('decline')}>
            {w.notForMe}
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
                <h2 className={s.h3}>{w.acceptQuote}</h2>
                {version && <p style={{ marginTop: 10, fontWeight: 600 }}>{version}</p>}
                <p className={s.small} style={{ marginTop: 10 }}>
                  {w.acceptIntro}{version ? ` ${w.otherVersionsClose}` : ''}
                </p>
                <label className={s.label} htmlFor="accept-name">{w.yourName}</label>
                <input id="accept-name" className={s.input} value={name} onChange={e => setName(e.target.value)} maxLength={120} required autoComplete="name" />
                <label className={s.check}>
                  <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} required />
                  <span>{w.agree}</span>
                </label>
                {error && <p className={s.error}>{error}</p>}
                <div className={s.priceActions}>
                  <button type="submit" className={s.button} disabled={busy || !agree || !name.trim()}>{busy ? w.sending : w.confirm}</button>
                  <button type="button" className={s.buttonGhost} onClick={() => setOpen(null)} disabled={busy}>{w.cancel}</button>
                </div>
              </form>
            ) : (
              <form onSubmit={e => { e.preventDefault(); void post('decline', { reason }) }}>
                <h2 className={s.h3}>{w.notQuiteRight}</h2>
                {version && <p className={s.small} style={{ marginTop: 10 }}>{w.declineVersion.replace('{version}', version)}</p>}
                <p className={s.small} style={{ marginTop: 10 }}>
                  {w.declineIntro}
                </p>
                <label className={s.label} htmlFor="decline-reason">{w.whatChange}</label>
                <textarea id="decline-reason" className={s.input} rows={4} value={reason} onChange={e => setReason(e.target.value)} maxLength={1000} />
                {error && <p className={s.error}>{error}</p>}
                <div className={s.priceActions}>
                  <button type="submit" className={s.button} disabled={busy}>{busy ? w.sending : w.send}</button>
                  <button type="button" className={s.buttonGhost} onClick={() => setOpen(null)} disabled={busy}>{w.cancel}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
