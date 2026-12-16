'use client'

// ============================================
// A plan's sendings and the customer's answers
// ============================================
// Each sending: when, how, to whom, whether the customer opened it, and their
// answer with what they wrote. The live link can be opened or copied; older
// ones are closed.

import { useEffect, useState } from 'react'
import { CheckCircle2, Copy, Eye, ExternalLink, Loader2, MessageSquareWarning } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'

interface Sending {
  id: string
  channel: string
  parts: string
  recipient: string | null
  created_at: string
  live: boolean
  url: string | null
  view_count: number
  last_viewed_at: string | null
  answer: 'agreed' | 'changes' | null
  answer_note: string | null
  answer_name: string | null
  answered_at: string | null
  days: number
  /** The options' names when it was sent with 2–3. */
  options: string[]
  answer_option: number | null
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')
const HOW: Record<string, string> = { whatsapp: 'WhatsApp', email: 'Email', link: 'Link copied' }
const WHAT: Record<string, string> = { page: 'web page', pdf: 'PDF', both: 'web page and PDF' }

export default function PlanSendings({ planId, refresh }: { planId: string; refresh: number }) {
  const [rows, setRows] = useState<Sending[] | null>(null)
  useEffect(() => {
    let live = true
    fetch(`/api/trip-plans/${planId}/sends`).then(r => r.json())
      .then(j => { if (live) setRows(j?.success ? j.data : []) })
      .catch(() => { if (live) setRows([]) })
    return () => { live = false }
  }, [planId, refresh])

  if (rows === null) return <div className="py-4 flex justify-center"><Loader2 className="w-4 h-4 animate-spin text-gray-400" /></div>
  if (rows.length === 0) return <p className="text-sm text-gray-500">Not sent yet.</p>

  return (
    <ul className="space-y-2">
      {rows.map(r => (
        <li key={r.id} className="bg-white border border-gray-200 rounded-lg p-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="font-medium text-gray-900">{HOW[r.channel] ?? r.channel}</span>
            <span className="text-gray-500">{WHAT[r.parts] ?? r.parts}{r.recipient ? ` to ${r.recipient}` : ''}</span>
            <span className="text-gray-400 text-xs">{when(r.created_at)} · {r.options.length > 1 ? `${r.options.length} options` : `${r.days} days`}</span>
            {r.url && (
              <span className="text-xs text-gray-500 inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" />{r.view_count ? `Opened ${r.view_count}×, last ${when(r.last_viewed_at)}` : 'Not opened yet'}</span>
            )}
            <span className="ml-auto flex items-center gap-2">
              {r.url && r.live && (
                <>
                  <a href={r.url} target="_blank" rel="noreferrer" className="text-xs text-primary-700 inline-flex items-center gap-1 hover:underline"><ExternalLink className="w-3.5 h-3.5" />Open</a>
                  <button onClick={() => navigator.clipboard.writeText(r.url!).then(() => showToast('success', 'Link copied'), () => {})} className="text-xs text-primary-700 inline-flex items-center gap-1 hover:underline"><Copy className="w-3.5 h-3.5" />Copy</button>
                </>
              )}
              {r.url && !r.live && <span className="text-xs text-gray-400">Link closed</span>}
            </span>
          </div>
          {r.answer && (
            <div className={`mt-2 text-sm rounded-md px-3 py-2 flex gap-2 ${r.answer === 'agreed' ? 'bg-green-50 text-green-900' : 'bg-amber-50 text-amber-900'}`}>
              {r.answer === 'agreed' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <MessageSquareWarning className="w-4 h-4 mt-0.5 shrink-0" />}
              <div>
                <span className="font-medium">{r.answer === 'agreed' ? (r.answer_option !== null && r.options[r.answer_option] ? `Chose ${r.options[r.answer_option]}` : 'This works for us') : 'Would like changes'}</span>
                {r.answer_name ? ` — ${r.answer_name}` : ''}{r.answered_at ? <span className="text-xs opacity-70"> · {when(r.answered_at)}</span> : null}
                {r.answer_note && <p className="mt-1 whitespace-pre-line">{r.answer_note}</p>}
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
