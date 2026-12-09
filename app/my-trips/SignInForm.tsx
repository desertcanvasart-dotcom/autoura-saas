'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import st from './my-trips.module.css'

/** Email or WhatsApp number → a 6-digit code → signed in to this company (docs/plans/TRAVELLER-ACCOUNT.md). */
export default function SignInForm({ company, whatsApp }: { company: string; whatsApp: boolean }) {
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
      const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company, ...body }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) { setError(data.error || 'Something went wrong — please try again'); return null }
      return data
    } catch {
      setError('Something went wrong — please try again'); return null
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
        {whatsApp ? 'Your email address or WhatsApp number' : 'Your email address'}
        <input
          className={st.field} type={whatsApp ? 'text' : 'email'} value={identity} onChange={e => setIdentity(e.target.value)}
          placeholder={whatsApp ? 'you@example.com or +44 7700 900123' : 'you@example.com'} autoComplete="email" autoFocus
        />
      </label>
      <p className={st.meta}>Use the one you gave us when you booked. We send you a 6-digit code, no password needed.</p>
      <button className={st.primary} type="submit" disabled={busy || !identity.trim()}>{busy ? 'Sending…' : 'Send me a code'}</button>
      {error && <p role="alert" className={st.bad}>{error}</p>}
    </form>
  ) : (
    <form className={st.form} onSubmit={e => { e.preventDefault(); if (code.replace(/\s/g, '').length === 6) void verify() }}>
      {message && <p role="status" className={st.ok}>{message}</p>}
      <label>
        The 6-digit code
        <input
          className={`${st.field} ${st.codeField}`} type="text" value={code} onChange={e => setCode(e.target.value)}
          inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123456" autoFocus
        />
      </label>
      <button className={st.primary} type="submit" disabled={busy || code.replace(/\s/g, '').length !== 6}>{busy ? 'Signing in…' : 'See my trips'}</button>
      <button className={st.link} type="button" disabled={busy} onClick={() => { setStep('identity'); setCode(''); setMessage(null); setError(null) }}>
        Use another address
      </button>
      {error && <p role="alert" className={st.bad}>{error}</p>}
    </form>
  )
}
