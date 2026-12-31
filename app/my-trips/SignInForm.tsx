'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { SignInWords } from '@/lib/customer-language/traveller-page-words'
import st from './my-trips.module.css'

/** Email or WhatsApp number → a 6-digit code → signed in to this company (docs/plans/TRAVELLER-ACCOUNT.md). */
export default function SignInForm({ company, whatsApp, language, words: w }: { company: string; whatsApp: boolean; language: string; words: SignInWords }) {
  const router = useRouter()
  const [identity, setIdentity] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'identity' | 'code'>('identity')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const post = async (path: string, body: Record<string, unknown>) => {
    setBusy(true); setError(null)
    try {
      const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company, language, ...body }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) { setError(data.error || w.wrong); return null }
      return data
    } catch {
      setError(w.wrong); return null
    } finally { setBusy(false) }
  }

  const sendCode = async () => {
    const data = await post('/api/traveller-auth/code', { identity })
    if (data) { setMessage(data.message); setStep('code') }
  }
  const verify = async () => {
    const data = await post('/api/traveller-auth/verify', { identity, code })
    if (data) router.refresh()
  }

  return step === 'identity' ? (
    <form className={st.form} onSubmit={e => { e.preventDefault(); if (identity.trim()) void sendCode() }}>
      <label>
        {whatsApp ? w.emailOrWhatsApp : w.email}
        <input
          className={st.field} type={whatsApp ? 'text' : 'email'} value={identity} onChange={e => setIdentity(e.target.value)}
          placeholder={whatsApp ? w.placeholderBoth : w.placeholderEmail} autoComplete="email" autoFocus
        />
      </label>
      <p className={st.meta}>{w.useTheOne}</p>
      <button className={st.primary} type="submit" disabled={busy || !identity.trim()}>{busy ? w.sending : w.sendCode}</button>
      {error && <p role="alert" className={st.bad}>{error}</p>}
    </form>
  ) : (
    <form className={st.form} onSubmit={e => { e.preventDefault(); if (code.replace(/\s/g, '').length === 6) void verify() }}>
      {message && <p role="status" className={st.ok}>{message}</p>}
      <label>
        {w.theCode}
        <input
          className={`${st.field} ${st.codeField}`} type="text" value={code} onChange={e => setCode(e.target.value)}
          inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123456" autoFocus
        />
      </label>
      <button className={st.primary} type="submit" disabled={busy || code.replace(/\s/g, '').length !== 6}>{busy ? w.signingIn : w.seeTrips}</button>
      <button className={st.link} type="button" disabled={busy} onClick={() => { setStep('identity'); setCode(''); setMessage(null); setError(null) }}>
        {w.another}
      </button>
      {error && <p role="alert" className={st.bad}>{error}</p>}
    </form>
  )
}
