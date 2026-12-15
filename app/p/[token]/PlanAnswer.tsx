'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import s from '@/components/customer-page/customer-page.module.css'

/**
 * The customer's answer to a trip plan: "This works for us" or "I'd like
 * changes" (with what to change). Nothing is booked or priced here: the team
 * is told, and sends the price or a new plan.
 */
export default function PlanAnswer({ token, staff, firstName, askHref, answered, options = [], answeredOption = null }: {
  token: string
  staff: boolean
  firstName: string | null
  askHref: string | null
  answered: 'agreed' | 'changes' | null
  /** The options' names when there are 2–3; the customer picks one. */
  options?: string[]
  answeredOption?: number | null
}) {
  const router = useRouter()
  const [open, setOpen] = useState<null | 'agreed' | 'changes'>(null)
  const [name, setName] = useState(firstName ?? '')
  const [note, setNote] = useState('')
  const [option, setOption] = useState<number | null>(answeredOption)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const post = async (answer: 'agreed' | 'changes') => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/p/${token}/answer`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answer, note, name, ...(option !== null && options.length > 1 ? { option } : {}) }),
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
      <div className={s.priceActions} style={{ justifyContent: 'center' }}>
        <button type="button" className={s.button} disabled={staff} onClick={() => setOpen('agreed')}>
          {answered === 'agreed' ? 'This works for us ✓' : options.length > 1 ? 'Choose a plan' : 'This works for us'}
        </button>
        <button type="button" className={s.buttonGhost} disabled={staff} onClick={() => setOpen('changes')}>I&apos;d like changes</button>
        {askHref && <a className={s.linkArrow} href={askHref}>Ask us a question</a>}
        <a className={s.linkArrow} href={`/api/p/${token}/pdf`}>Download PDF</a>
      </div>
      {staff && (
        <p className={`${s.small} ${s.muted}`} style={{ marginTop: 16 }}>
          Your customer answers here. The buttons do nothing while you are signed in.
        </p>
      )}

      {open && (
        <div className={s.overlay} role="dialog" aria-modal="true" onClick={e => { if (e.target === e.currentTarget && !busy) setOpen(null) }}>
          <div className={s.dialog}>
            <form onSubmit={e => { e.preventDefault(); void post(open) }}>
              <h2 className={s.h3}>{open === 'agreed' ? (options.length > 1 ? 'Which plan works for you?' : 'This plan works for us') : 'What would you like to change?'}</h2>
              {open === 'agreed' && options.length > 1 && (
                <div role="radiogroup" style={{ marginTop: 12 }}>
                  {options.map((label, k) => (
                    <label key={k} className={s.check}>
                      <input type="radio" name="plan-option" checked={option === k} onChange={() => setOption(k)} required />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              )}
              <p className={s.small} style={{ marginTop: 10 }}>
                {open === 'agreed'
                  ? 'We will prepare the price for this plan and send it to you. Nothing is booked yet.'
                  : 'Tell us in your own words: days, places, pace, hotels, anything. We will send you a new plan.'}
              </p>
              <label className={s.label} htmlFor="plan-name">Your name</label>
              <input id="plan-name" className={s.input} value={name} onChange={e => setName(e.target.value)} maxLength={120} autoComplete="name" />
              <label className={s.label} htmlFor="plan-note">{open === 'agreed' ? 'Anything to add? (optional)' : 'What to change'}</label>
              <AutoFocusArea id="plan-note" value={note} onChange={setNote} required={open === 'changes'} />
              {error && <p className={s.error}>{error}</p>}
              <div className={s.priceActions}>
                <button type="submit" className={s.button} disabled={busy || (open === 'changes' && !note.trim()) || (open === 'agreed' && options.length > 1 && option === null)}>{busy ? 'Sending…' : 'Send'}</button>
                <button type="button" className={s.buttonGhost} onClick={() => setOpen(null)} disabled={busy}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}

function AutoFocusArea({ id, value, onChange, required }: { id: string; value: string; onChange: (v: string) => void; required: boolean }) {
  const [el, setEl] = useState<HTMLTextAreaElement | null>(null)
  useEffect(() => { if (required) el?.focus() }, [el, required])
  return <textarea ref={setEl} id={id} className={s.input} rows={4} value={value} onChange={e => onChange(e.target.value)} maxLength={4000} required={required} />
}
