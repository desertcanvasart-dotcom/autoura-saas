'use client'
// Settings › WhatsApp: the company's templates in its Meta WhatsApp account,
// and a form to create one and send it to WhatsApp for approval
// (app/api/settings/whatsapp-templates/meta). Everyone sees the list;
// owners and admins create.
import { useEffect, useState } from 'react'
import { FileText, Loader2, RefreshCw } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { showToast } from '@/app/contexts/ToastContext'
import {
  BODY_LIMIT, TEMPLATE_LANGUAGES, checkNewTemplate, examplesNeeded, type TemplateCategory,
} from '@/lib/whatsapp-template-new'
import { PURPOSES, purposeInfo, type TemplateField, type TemplatePurpose } from '@/lib/whatsapp-templates'
import BlankFields from '@/components/whatsapp/BlankFields'

interface Row { id: string; name: string; language: string; status: string; category: string | null; body: string; rejectionReason: string | null }
interface Data { available: boolean; reason?: string; number?: string; shared?: boolean; templates: Row[] }

const STATUS_STYLE: Record<string, string> = {
  approved: 'bg-green-50 text-green-700',
  pending: 'bg-amber-50 text-amber-700',
  in_appeal: 'bg-amber-50 text-amber-700',
  rejected: 'bg-red-50 text-red-700',
  paused: 'bg-gray-100 text-gray-700',
  disabled: 'bg-gray-100 text-gray-700',
}
const STATUS_WORD: Record<string, string> = { approved: 'Approved', pending: 'Waiting for WhatsApp', rejected: 'Rejected', paused: 'Paused', disabled: 'Disabled', in_appeal: 'In appeal' }

const EMPTY = { name: '', language: 'en', category: 'UTILITY' as TemplateCategory, body: '', examples: [] as string[], purpose: '' as TemplatePurpose | '', fields: [] as (TemplateField | '')[] }

export default function MetaTemplatesCard({ onCreated }: { onCreated?: () => void }) {
  const { canAccess } = useRole()
  const canEdit = canAccess(['admin'])
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    fetch('/api/settings/whatsapp-templates/meta')
      .then(r => r.json())
      .then(j => setData(j?.success ? j.data : { available: false, reason: j?.error || 'Could not load the templates', templates: [] }))
      .catch(() => setData({ available: false, reason: 'Could not load the templates', templates: [] }))
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  const needed = examplesNeeded(form.body)
  const setExample = (i: number, v: string) => setForm(f => { const ex = [...f.examples]; ex[i] = v; return { ...f, examples: ex } })

  const submit = async () => {
    const checked = checkNewTemplate(form)
    if (!checked.ok) { showToast('error', checked.error); return }
    const fields = Array.from({ length: needed }, (_, i) => form.fields[i] ?? '')
    if (form.purpose && fields.some(f => !f)) { showToast('error', 'Choose what goes in each blank.'); return }
    setSaving(true)
    const r = await fetch('/api/settings/whatsapp-templates/meta', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...checked.template, ...(form.purpose && { purpose: form.purpose, fields }) }),
    })
    const j = await r.json().catch(() => null)
    setSaving(false)
    if (!r.ok || !j?.success) { showToast('error', j?.error || 'WhatsApp did not accept the template'); return }
    showToast('success', `"${j.data.name}" sent to WhatsApp: ${STATUS_WORD[j.data.status] ?? j.data.status}.${
      !form.purpose ? '' : j.data.saved ? ' Autoura will use it once it is approved.' : ' Your approved one stays in use; add this name above to replace it.'}`)
    onCreated?.()
    setForm(EMPTY)
    setOpen(false)
    load()
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-2">
        <FileText className="w-4 h-4 text-gray-500" />
        <h2 className="text-sm font-semibold text-gray-900">WhatsApp templates</h2>
        {data?.available && (
          <button type="button" onClick={load} disabled={loading} className="ml-auto inline-flex items-center gap-1 text-xs text-gray-600 hover:text-gray-900 disabled:opacity-50" aria-label="Refresh templates">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        )}
      </div>
      <p className="text-xs text-gray-600 mb-4">
        Templates are the messages WhatsApp approves in advance, for when a client has not written in 24 hours.
        Create one here and it goes to WhatsApp for approval. Say what it is for, and Autoura uses it by itself once it is approved.
      </p>

      {!data ? (
        <div className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>
      ) : !data.available ? (
        <p className="text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2">{data.reason}</p>
      ) : (
        <>
          <p className="text-xs text-gray-500 mb-2">
            WhatsApp account of {data.number}{data.shared ? ' (the shared Autoura number)' : ''}.
          </p>
          {data.templates.length === 0 ? (
            <p className="text-sm text-gray-500 mb-3">No templates yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100 mb-3">
              {data.templates.map(t => (
                <li key={t.id || `${t.name}-${t.language}`} className="py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="text-xs text-gray-800">{t.name}</code>
                    <span className="text-xs text-gray-500">{t.language}</span>
                    {t.category && <span className="text-xs text-gray-500">{t.category.toLowerCase()}</span>}
                    <span className={`ml-auto text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_STYLE[t.status] ?? 'bg-gray-100 text-gray-700'}`}>
                      {STATUS_WORD[t.status] ?? t.status}
                    </span>
                  </div>
                  {t.body && <p className="mt-1 text-xs text-gray-600 whitespace-pre-line line-clamp-3">{t.body}</p>}
                  {t.rejectionReason && <p className="mt-1 text-xs text-red-600">Reason: {t.rejectionReason}</p>}
                </li>
              ))}
            </ul>
          )}

          {canEdit && !open && (
            <button type="button" onClick={() => setOpen(true)} className="px-3 py-1.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700">
              New template
            </button>
          )}

          {canEdit && open && (
            <div className="mt-2 space-y-3 border-t border-gray-100 pt-3">
              <label className="block text-xs text-gray-700">
                What is it for?
                <select
                  value={form.purpose}
                  onChange={e => {
                    const purpose = e.target.value as TemplatePurpose | ''
                    // Its example is a start: only into an empty message, never over somebody's text.
                    setForm(f => ({ ...f, purpose, fields: [], ...(purpose && !f.body.trim() && { body: purposeInfo(purpose).example }), ...(purpose && !f.name && { name: purpose }) }))
                  }}
                  className="mt-1 w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white"
                >
                  <option value="">Nothing in Autoura (only create it at WhatsApp)</option>
                  {PURPOSES.map(p => <option key={p} value={p}>{purposeInfo(p).label}</option>)}
                </select>
                {form.purpose && <span className="mt-1 block text-gray-500">Used when: {purposeInfo(form.purpose).when}</span>}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="text-xs text-gray-700 sm:col-span-1">
                  Name
                  <input
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]+/g, '_') }))}
                    placeholder="booking_follow_up"
                    className="mt-1 w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg font-mono"
                  />
                </label>
                <label className="text-xs text-gray-700">
                  Language
                  <select value={form.language} onChange={e => setForm(f => ({ ...f, language: e.target.value }))} className="mt-1 w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white">
                    {TEMPLATE_LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
                  </select>
                </label>
                <label className="text-xs text-gray-700">
                  Kind
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value as TemplateCategory }))} className="mt-1 w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white">
                    <option value="UTILITY">Utility (about a booking or enquiry)</option>
                    <option value="MARKETING">Marketing (offers, promotions)</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs text-gray-700">
                Message
                <textarea
                  value={form.body}
                  onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
                  rows={4}
                  maxLength={BODY_LIMIT}
                  placeholder="Hello {{1}}, we are following up on your trip enquiry. Reply here whenever suits you."
                  className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 rounded-lg"
                />
                <span className="block mt-1 text-gray-500">
                  {form.body.length}/{BODY_LIMIT}. Use {'{{1}}'}, {'{{2}}'} … for parts that change, such as the client&rsquo;s name.
                </span>
              </label>
              {form.purpose && <BlankFields purpose={form.purpose} count={needed} value={form.fields} onChange={fields => setForm(f => ({ ...f, fields }))} />}
              {needed > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-gray-700">A sample for each blank, for WhatsApp&rsquo;s reviewers:</p>
                  {Array.from({ length: needed }, (_, i) => (
                    <label key={i} className="flex items-center gap-2 text-xs text-gray-700">
                      <code className="w-10">{`{{${i + 1}}}`}</code>
                      <input value={form.examples[i] ?? ''} onChange={e => setExample(i, e.target.value)} placeholder={i === 0 ? 'Maria' : 'sample'} className="flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-lg" />
                    </label>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2">
                <button type="button" onClick={submit} disabled={saving} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50">
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Send to WhatsApp for approval
                </button>
                <button type="button" onClick={() => { setOpen(false); setForm(EMPTY) }} disabled={saving} className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
