'use client'
// Settings → WhatsApp: the company's approved follow-up templates, one per
// language (lib/whatsapp-templates.ts). The inbox sends one when a client has
// not written for 24 hours, the only message WhatsApp then allows.
// Everyone sees them; owners and admins add or remove.
import { useEffect, useState } from 'react'
import { Clock, Loader2 } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { showToast } from '@/app/contexts/ToastContext'
import { FOLLOW_UP_LANGUAGES, FOLLOW_UP_LANGUAGE_NAMES, type FollowUpLanguage } from '@/lib/whatsapp-templates'

interface Row {
  language: FollowUpLanguage
  body: string | null
  contentSid: string | null
  approval: string | null
  metaName: string | null
  metaApproval: string | null
}
type Kind = 'twilio' | 'meta'
const KIND: Record<Kind, { label: string; field: 'contentSid' | 'metaName'; placeholder: string }> = {
  twilio: { label: 'Twilio', field: 'contentSid', placeholder: 'HX…' },
  meta: { label: 'Meta', field: 'metaName', placeholder: 'template_name' },
}

export default function FollowUpTemplatesCard() {
  const { canAccess } = useRole()
  const canEdit = canAccess(['admin'])
  const [rows, setRows] = useState<Row[] | null>(null)
  const [provider, setProvider] = useState<Kind>('twilio')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)

  const load = () =>
    fetch('/api/settings/whatsapp-templates')
      .then(r => r.json())
      .then(j => { if (j?.success) { setRows(j.data.templates); setProvider(j.data.provider === 'meta' ? 'meta' : 'twilio') } })
      .catch(() => setRows([]))
  useEffect(() => { load() }, [])

  const save = async (language: FollowUpLanguage, kind: Kind, value: string) => {
    const key = `${language}:${kind}`
    setBusy(key)
    const r = await fetch('/api/settings/whatsapp-templates', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, [KIND[kind].field]: value }),
    })
    const j = await r.json().catch(() => null)
    setBusy(null)
    if (!r.ok || !j?.success) { showToast('error', j?.error || 'Could not save'); return }
    showToast('success', `${FOLLOW_UP_LANGUAGE_NAMES[language]} follow-up ${value ? 'saved' : 'removed'} (${KIND[kind].label})`)
    setDrafts(d => ({ ...d, [key]: '' }))
    load()
  }

  const line = (language: FollowUpLanguage, kind: Kind, row: Row | undefined) => {
    const key = `${language}:${kind}`
    const id = kind === 'meta' ? row?.metaName : row?.contentSid
    const approval = kind === 'meta' ? row?.metaApproval : row?.approval
    return (
      <div key={kind} className="flex flex-wrap items-center gap-2">
        <span className={`w-14 text-xs ${provider === kind ? 'font-semibold text-gray-900' : 'text-gray-500'}`}>{KIND[kind].label}</span>
        {id ? (
          <>
            <code className="text-xs text-gray-600">{id}</code>
            <span className={`text-xs font-medium ${approval === 'approved' ? 'text-green-700' : 'text-amber-700'}`}>
              {approval === 'approved' ? 'Approved by WhatsApp' : `WhatsApp status: ${approval}`}
            </span>
            {canEdit && (
              <button type="button" onClick={() => save(language, kind, '')} disabled={busy !== null} className="ml-auto text-xs text-red-600 hover:underline disabled:opacity-50">
                Remove
              </button>
            )}
          </>
        ) : canEdit ? (
          <>
            <input
              value={drafts[key] ?? ''}
              onChange={e => setDrafts(d => ({ ...d, [key]: e.target.value }))}
              placeholder={KIND[kind].placeholder}
              aria-label={`${FOLLOW_UP_LANGUAGE_NAMES[language]} template, ${KIND[kind].label}`}
              className="flex-1 min-w-[12rem] px-3 py-1.5 text-sm border border-gray-200 rounded-lg font-mono"
            />
            <button
              type="button"
              onClick={() => save(language, kind, (drafts[key] ?? '').trim())}
              disabled={busy !== null || !(drafts[key] ?? '').trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {busy === key && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save
            </button>
          </>
        ) : (
          <span className="text-xs text-gray-500">Not set up</span>
        )}
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-2">
        <Clock className="w-4 h-4 text-gray-500" />
        <h2 className="text-sm font-semibold text-gray-900">Follow-up templates</h2>
      </div>
      <p className="text-xs text-gray-600 mb-2">
        WhatsApp lets you type freely only within 24 hours of the client&rsquo;s last message. After that, only an
        approved template is delivered. The inbox then offers &ldquo;Send follow-up&rdquo;.
      </p>
      <p className="text-xs text-gray-600 mb-4">
        Your number sends through <strong>{KIND[provider].label}</strong>, so that one is used.
        {provider === 'twilio'
          ? ' Paste the template ID from Twilio (starts with HX).'
          : ' Type the template name exactly as WhatsApp Manager shows it.'}
        {' '}A template approved once can be named for both.
      </p>
      {!rows ? (
        <div className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>
      ) : (
        <div className="divide-y divide-gray-100">
          {FOLLOW_UP_LANGUAGES.map(language => {
            const row = rows.find(r => r.language === language)
            const order: Kind[] = provider === 'meta' ? ['meta', 'twilio'] : ['twilio', 'meta']
            return (
              <div key={language} className="py-3">
                <p className="text-sm font-medium text-gray-800 mb-1.5">{FOLLOW_UP_LANGUAGE_NAMES[language]}</p>
                <div className="space-y-1.5">{order.map(kind => line(language, kind, row))}</div>
                {row?.body && <p className="mt-1.5 text-xs text-gray-600 whitespace-pre-line">{row.body}</p>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
