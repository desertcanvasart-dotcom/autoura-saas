'use client'

// ============================================
// "Plan first" — a conversation becomes a trip plan
// ============================================
// The inbox's Parse › Plan first, New plan › From a conversation on the Trip
// plans page, and Plan first on the Quote Builder's pasted text or uploaded
// file, land here with the text (in this
// tab's sessionStorage, ?handoff=, lib/grid-handoff.ts) and the client it is
// with. The AI reads the days without rates or prices (the Pricing Grid's
// structure-only reading), the plan is saved, and its editor opens. Nothing
// is priced. If the reading fails, the plan opens empty with the request kept
// beside it, to write by hand.

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { takeConversation } from '@/lib/grid-handoff'
import { showToast } from '@/app/contexts/ToastContext'
import { daysFromParsed, type ParsedDay } from '@/lib/trip-plans/core'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function fromUrlBase64(s: string): string {
  try {
    let b = s.replace(/-/g, '+').replace(/_/g, '/')
    while (b.length % 4) b += '='
    const bin = atob(b)
    return new TextDecoder('utf-8').decode(Uint8Array.from(bin, c => c.charCodeAt(0)))
  } catch {
    return ''
  }
}

export default function NewTripPlanFromConversation() {
  const router = useRouter()
  const { t, tn } = useI18n()
  const started = useRef(false)
  const [step, setStep] = useState(msg('Reading the conversation…'))

  useEffect(() => {
    if (started.current) return
    started.current = true
    const params = new URLSearchParams(window.location.search)
    const handoff = params.get('handoff')
    const text = (handoff ? takeConversation(handoff) : null) ?? (params.get('conversation') ? fromUrlBase64(params.get('conversation')!) : '')
    const source = params.get('source') === 'email' ? 'email' : params.get('source') === 'whatsapp' ? 'whatsapp' : 'manual'
    const clientId = params.get('clientId')
    const clientName = params.get('clientName')

    const run = async () => {
      let days: ReturnType<typeof daysFromParsed> = []
      let startDate: string | null = null
      let adults: number | null = null
      let learned = 0
      if (text.trim().length >= 10) {
        try {
          const res = await fetch('/api/pricing-grid/parse', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // learn: the AI also reads what earlier customers asked to change.
            body: JSON.stringify({ text, mode: 'structure', learn: true }),
          })
          const j = await res.json().catch(() => null)
          if (j?.success && Array.isArray(j.days)) {
            days = daysFromParsed(j.days as ParsedDay[])
            const sd = j.metadata?.startDate
            if (typeof sd === 'string' && ISO_DATE.test(sd)) startDate = sd
            const pax = Number(j.metadata?.pax)
            if (Number.isInteger(pax) && pax > 0) adults = pax
            if (Number(j.lessonsUsed) > 0) learned = Number(j.lessonsUsed)
          } else {
            showToast('warning', [j?.error && t(j.error), t('The AI could not read the days. The plan opens empty, with the request beside it.')].filter(Boolean).join(' '))
          }
        } catch {
          showToast('warning', t('The AI could not read the days. The plan opens empty, with the request beside it.'))
        }
      }
      setStep(msg('Saving the plan…'))
      const res = await fetch('/api/trip-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source,
          days,
          start_date: startDate,
          // The reading counts everyone; children's ages are set in the plan.
          adults,
          request_text: text || null,
          ...(clientId ? { client_id: clientId } : {}),
          ...(clientName ? { client_name: clientName } : {}),
        }),
      })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) {
        showToast('error', t(j?.error || 'Could not start the plan'))
        router.replace('/trip-plans')
        return
      }
      if (learned) showToast('info', tn(learned, { one: 'The draft took account of {count} change earlier customers asked for. Check the days.', other: 'The draft took account of {count} changes earlier customers asked for. Check the days.' }))
      router.replace(`/trip-plans/${j.data.id}`)
    }
    run()
    // Runs once; what it says is said in the language of that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  return (
    <div className="py-24 flex flex-col items-center gap-3 text-sm text-gray-600">
      <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      {t(step)}
      <span className="text-xs text-gray-400">{t('No prices are looked up for a plan.')}</span>
    </div>
  )
}
