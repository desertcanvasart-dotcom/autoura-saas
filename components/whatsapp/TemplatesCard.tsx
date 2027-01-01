'use client'
// Settings › WhatsApp: the approved messages the company sends when somebody
// has not written for 24 hours, by purpose and language (lib/whatsapp-templates).
// Everyone sees them; owners and admins change them.
import { useCallback, useEffect, useState } from 'react'
import { Clock, Loader2 } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { showToast } from '@/app/contexts/ToastContext'
import BlankFields from '@/components/whatsapp/BlankFields'
import {
  FOLLOW_UP_LANGUAGES, FOLLOW_UP_LANGUAGE_NAMES, PURPOSES, blanksIn, purposeInfo, templateProblem,
  type FollowUpLanguage, type StoredTemplate, type TemplateField, type TemplatePurpose,
} from '@/lib/whatsapp-templates'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

type Row = StoredTemplate & { problem: string | null }
type Kind = 'twilio' | 'meta'
const KIND: Record<Kind, { label: string; field: 'contentSid' | 'metaName'; placeholder: string }> = {
  twilio: { label: 'Twilio', field: 'contentSid', placeholder: 'HX…' },
  meta: { label: 'Meta', field: 'metaName', placeholder: 'template_name' },
}

export default function TemplatesCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const { t } = useI18n()
  const { canAccess } = useRole()
  const canEdit = canAccess(['admin'])
  const [purpose, setPurpose] = useState<TemplatePurpose>('follow_up')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [provider, setProvider] = useState<Kind>('twilio')
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState<FollowUpLanguage | ''>('')
  const [ids, setIds] = useState<Record<string, string>>({})
  const [blanks, setBlanks] = useState<Record<string, (TemplateField | '')[]>>({})

  const load = useCallback(() => {
    fetch('/api/settings/whatsapp-templates').then(r => r.json()).then(j => {
      if (!j?.success) { setError(j?.error || msg('Could not load the templates')); return }
      setError(null); setRows(j.data.templates); setProvider(j.data.provider === 'meta' ? 'meta' : 'twilio')
    }).catch(() => setError(msg('Could not load the templates')))
  }, [])
  useEffect(() => { load() }, [load, refreshKey])

  const save = async (language: FollowUpLanguage, change: Record<string, unknown>, done: string) => {
    setBusy(true)
    const r = await fetch('/api/settings/whatsapp-templates', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ purpose, language, ...change }),
    }).catch(() => null)
    const j = await r?.json().catch(() => null)
    setBusy(false)
    if (!r?.ok || !j?.success) { showToast('error', t(j?.error || 'Could not save')); return }
    showToast('success', done)
    setIds({}); setBlanks({}); setAdding('')
    load()
  }

  const idLine = (language: FollowUpLanguage, kind: Kind, row: Row | undefined) => {
    const id = kind === 'meta' ? row?.meta?.name : row?.contentSid
    const key = `${language}:${kind}`
    const typed = (ids[key] ?? '').trim()
    return (
      <div key={kind} className="flex flex-wrap items-center gap-2">
        <span className="w-12 text-xs text-gray-600">{KIND[kind].label}</span>
        {id ? (
          <>
            <code className="min-w-0 break-all text-xs text-gray-600">{id}</code>
            {canEdit && (
              <button type="button" disabled={busy} onClick={() => save(language, { [KIND[kind].field]: '' }, t('{name} template removed', { name: KIND[kind].label }))} className="ml-auto text-xs text-red-600 hover:underline disabled:opacity-50">
                {t('Remove')}
              </button>
            )}
          </>
        ) : canEdit ? (
          <>
            <input
              value={ids[key] ?? ''}
              onChange={e => setIds(d => ({ ...d, [key]: e.target.value }))}
              placeholder={KIND[kind].placeholder}
              aria-label={`${t(FOLLOW_UP_LANGUAGE_NAMES[language])}, ${KIND[kind].label}`}
              className="min-w-[10rem] flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-lg font-mono"
            />
            <button
              type="button"
              disabled={busy || !typed}
              onClick={() => save(language, { [KIND[kind].field]: typed }, t('{name} template saved', { name: t(FOLLOW_UP_LANGUAGE_NAMES[language]) }))}
              className="px-3 py-1.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {t('Save')}
            </button>
          </>
        ) : <span className="text-xs text-gray-500">{t('Not set up')}</span>}
      </div>
    )
  }

  const saved = (rows ?? []).filter(r => r.purpose === purpose)
  const shown = FOLLOW_UP_LANGUAGES.filter(l => l === adding || saved.some(r => r.language === l))
  const free = FOLLOW_UP_LANGUAGES.filter(l => !shown.includes(l))

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-2">
        <Clock className="w-4 h-4 text-gray-500" />
        <h2 className="text-sm font-semibold text-gray-900">{t('When they have been quiet for 24 hours')}</h2>
      </div>
      <p className="text-xs text-gray-600 mb-4">
        {t('You can type freely only within 24 hours of somebody’s last message. After that, WhatsApp delivers only a template it approved. Autoura uses yours, in the client’s language when you have it, else in English.')}
      </p>

      <div role="tablist" aria-label={t('What the template is for')} className="mb-3 flex flex-wrap gap-1.5">
        {PURPOSES.map(p => {
          const ready = rows?.some(r => r.purpose === p && !r.problem)
          return (
            <button
              key={p} type="button" role="tab" aria-selected={p === purpose}
              onClick={() => { setPurpose(p); setAdding(''); setIds({}); setBlanks({}) }}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${p === purpose ? 'border-primary-600 bg-primary-600 text-white' : 'border-gray-200 text-gray-700 hover:bg-gray-50'}`}
            >
              {t(purposeInfo(p).label)}{rows && !ready ? ` ${t('(none ready)')}` : ''}
            </button>
          )
        })}
      </div>
      <p className="mb-2 text-xs text-gray-600">{t('Used when: {when}', { when: t(purposeInfo(purpose).when) })}</p>

      {error ? (
        <p className="text-sm text-red-700">{t(error)} <button type="button" onClick={load} className="underline">{t('Try again')}</button></p>
      ) : !rows ? (
        <div className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> {t('Loading…')}</div>
      ) : (
        <>
          {shown.length === 0 && <p className="py-2 text-sm text-gray-500">{t('None yet. Without one, Autoura tells you the message cannot go.')}</p>}
          <div className="divide-y divide-gray-100">
            {shown.map(language => {
              const row = saved.find(r => r.language === language)
              const count = row ? blanksIn(row.body) : 0
              const fields = blanks[language] ?? row?.fields ?? []
              return (
                <div key={language} className="space-y-1.5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-gray-800">{t(FOLLOW_UP_LANGUAGE_NAMES[language])}</p>
                    {row && (row.problem
                      ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">{templateProblem(row, provider, t) ?? row.problem}</span>
                      : <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">{t('Ready')}</span>)}
                  </div>
                  {row?.rejectionReason && <p className="text-xs text-red-700">{t('WhatsApp’s reason: {reason}', { reason: row.rejectionReason })}</p>}
                  {row?.body && <p className="whitespace-pre-line text-xs text-gray-600">{row.body}</p>}
                  {row && canEdit && (
                    <>
                      <BlankFields purpose={purpose} count={count} value={fields} disabled={busy} onChange={f => setBlanks(b => ({ ...b, [language]: f }))} />
                      {blanks[language] && (
                        <button
                          type="button" disabled={busy || fields.length < count || fields.some(f => !f)}
                          onClick={() => save(language, { fields }, t('Blanks saved'))}
                          className="px-3 py-1.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
                        >
                          {t('Save blanks')}
                        </button>
                      )}
                    </>
                  )}
                  {/* The connection in use first; the other only when it holds something. */}
                  {idLine(language, provider, row)}
                  {(provider === 'meta' ? row?.contentSid : row?.meta) && idLine(language, provider === 'meta' ? 'twilio' : 'meta', row)}
                </div>
              )
            })}
          </div>
          {canEdit && !adding && (
            <select
              value="" aria-label={t('Add a language')} onChange={e => setAdding(e.target.value as FollowUpLanguage)}
              className="mt-2 px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white"
            >
              <option value="">{t('Add a template that is approved already…')}</option>
              {free.map(l => <option key={l} value={l}>{t(FOLLOW_UP_LANGUAGE_NAMES[l])}</option>)}
            </select>
          )}
        </>
      )}
    </div>
  )
}
