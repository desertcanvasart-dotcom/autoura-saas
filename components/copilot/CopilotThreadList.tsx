'use client'

import { MessageSquare, Mail, Clock } from 'lucide-react'
import type { CopilotThreadSummary } from '@/app/types/copilot'
import { msg, type Words } from '@/lib/i18n/core'
import { useI18n } from '@/components/i18n/LanguageProvider'

const URGENCY: Record<string, string> = {
  urgent: 'bg-red-500',
  high: 'bg-amber-500',
  normal: 'bg-gray-300',
  low: 'bg-gray-200',
}

const URGENCY_LABEL: Record<string, string> = { urgent: msg('urgent'), high: msg('high'), normal: msg('normal'), low: msg('low') }

function timeAgo(iso: string | null, t: Words['t']): string {
  if (!iso) return ''
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return t('now')
  if (mins < 60) return t('{n}m', { n: mins })
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return t('{n}h', { n: hrs })
  return t('{n}d', { n: Math.floor(hrs / 24) })
}

export default function CopilotThreadList({
  threads, selectedId, onSelect, loading,
}: {
  threads: CopilotThreadSummary[]
  selectedId: string | null
  onSelect: (id: string) => void
  loading: boolean
}) {
  const { t, tn } = useI18n()
  if (loading) {
    return <div className="p-6 flex justify-center"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500" /></div>
  }
  if (threads.length === 0) {
    return (
      <div className="p-6 text-center text-sm text-gray-400">
        <MessageSquare className="h-8 w-8 mx-auto mb-2 text-gray-300" />
        {t('No threads awaiting review.')}
      </div>
    )
  }

  return (
    <div className="divide-y divide-gray-100">
      {threads.map(th => {
        const active = th.id === selectedId
        return (
          <button
            key={th.id}
            onClick={() => onSelect(th.id)}
            className={`w-full text-left px-3 py-3 hover:bg-gray-50 transition-colors ${active ? 'bg-primary-500/5 border-l-2 border-primary-500' : 'border-l-2 border-transparent'}`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-1.5 h-1.5 rounded-full ${URGENCY[th.urgency] || URGENCY.normal}`} title={t(URGENCY_LABEL[th.urgency] ?? th.urgency)} />
              {th.channel === 'whatsapp'
                ? <MessageSquare className="h-3.5 w-3.5 text-green-600 shrink-0" />
                : <Mail className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
              <span className="text-sm font-medium text-gray-900 truncate flex-1">
                {th.client_name || th.contact_info}
              </span>
              <span className="text-xs text-gray-400 flex items-center gap-0.5 shrink-0">
                <Clock className="h-2.5 w-2.5" />{timeAgo(th.last_draft_at || th.last_message_at, t)}
              </span>
            </div>
            {th.subject && <p className="text-xs text-gray-500 truncate mb-0.5">{th.subject}</p>}
            <p className="text-xs text-gray-400 truncate">{th.latest_inbox_snippet || '—'}</p>
            {th.pending_draft_count > 0 && (
              <span className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-primary-500/10 text-primary-500">
                {tn(th.pending_draft_count, { one: '{count} draft to review', other: '{count} drafts to review' })}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
