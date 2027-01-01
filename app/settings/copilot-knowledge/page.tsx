'use client'

import { useEffect, useState } from 'react'
import { Plus, Loader2, Trash2, Edit3, X, Save, BookOpen, FileText, MapPin, HelpCircle, Sparkles, Power, Upload, Check } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { msg } from '@/lib/i18n/core'

type SourceType = 'kb_faq' | 'kb_policy' | 'kb_tour' | 'kb_custom'

interface Entry {
  id: string
  source_type: SourceType
  title: string | null
  query_text: string
  answer_text: string
  metadata: { question?: string | null; total_chunks?: number }
  is_active: boolean
  updated_at: string
}

const TYPE_META: Record<SourceType, { label: string; icon: React.ComponentType<{ className?: string }>; color: string; hint: string }> = {
  kb_faq:    { label: msg('FAQ'),          icon: HelpCircle, color: 'text-blue-600 bg-blue-50 border-blue-200',       hint: msg('Question + answer pairs the copilot should know.') },
  kb_policy: { label: msg('Policy'),       icon: FileText,   color: 'text-red-600 bg-red-50 border-red-200',           hint: msg('Cancellation, refunds, terms — authoritative rules.') },
  kb_tour:   { label: msg('Tour'),         icon: MapPin,     color: 'text-green-600 bg-green-50 border-green-200',     hint: msg('Tour descriptions, itineraries, what\'s included.') },
  kb_custom: { label: msg('Other'),        icon: BookOpen,   color: 'text-primary-600 bg-primary-50 border-primary-200',  hint: msg('Anything else the copilot should draw on.') },
}

type Tone = 'professional' | 'friendly' | 'formal'
const TONE_LABEL: Record<Tone, string> = { professional: msg('Professional'), friendly: msg('Friendly'), formal: msg('Formal') }

export default function CopilotKnowledgePage() {
  const { t } = useI18n()
  const dialog = useConfirmDialog()
  const [entries, setEntries] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<SourceType | 'all'>('all')
  const [editing, setEditing] = useState<Entry | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [showBulk, setShowBulk] = useState(false)
  const [tone, setTone] = useState<Tone>('professional')
  const [toneSaving, setToneSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    const res = await fetch('/api/copilot/knowledge')
    const data = await res.json()
    if (data.success) setEntries(data.entries)
    setLoading(false)
  }

  const loadSettings = async () => {
    const res = await fetch('/api/copilot/settings')
    const data = await res.json()
    if (data.success && data.settings?.tone) setTone(data.settings.tone)
  }

  const saveTone = async (next: Tone) => {
    setTone(next)
    setToneSaving(true)
    await fetch('/api/copilot/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tone: next }),
    }).catch(() => {})
    setToneSaving(false)
  }

  useEffect(() => { load(); loadSettings() }, [])

  const visible = filter === 'all' ? entries : entries.filter((e) => e.source_type === filter)

  const toggleActive = async (entry: Entry) => {
    await fetch(`/api/copilot/knowledge/${entry.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !entry.is_active }),
    })
    setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, is_active: !e.is_active } : e)))
  }

  const remove = async (entry: Entry) => {
    if (!(await dialog.confirm({ message: t('Delete "{name}"?', { name: entry.title || entry.query_text.slice(0, 40) }), variant: 'danger', confirmText: t('Delete') }))) return
    await fetch(`/api/copilot/knowledge/${entry.id}`, { method: 'DELETE' })
    setEntries((prev) => prev.filter((e) => e.id !== entry.id))
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      <div className="flex items-center justify-end mb-6 gap-4">
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setShowBulk(true)}
            className="flex items-center gap-2 border border-primary-200 text-primary-700 px-3 py-2 rounded-lg hover:bg-primary-50 text-sm"
          >
            <Upload className="w-4 h-4" />
            {t('Bulk import')}
          </button>
          <button
            onClick={() => setShowNew(true)}
            className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 text-sm"
          >
            <Plus className="w-4 h-4" />
            {t('Add entry')}
          </button>
        </div>
      </div>

      {/* Tone preference card */}
      <div className="mb-6 border border-primary-100 bg-primary-50/40 rounded-lg p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-gray-800 mb-1">{t('Your copilot tone')}</h3>
            <p className="text-xs text-gray-500">
              <SentenceWith text={t('Controls how drafts sound when {you} ask for suggestions. Each teammate can pick their own.')} parts={{ you: <em>{t('you')}</em> }} />
            </p>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {(['professional', 'friendly', 'formal'] as Tone[]).map((option) => (
              <button
                key={option}
                onClick={() => saveTone(option)}
                disabled={toneSaving}
                className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded-full border ${
                  tone === option
                    ? 'bg-primary-600 text-white border-primary-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-primary-300'
                }`}
              >
                {tone === option && <Check className="w-3 h-3" />}
                {t(TONE_LABEL[option])}
              </button>
            ))}
            {toneSaving && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400 ml-1" />}
          </div>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <FilterPill active={filter === 'all'} onClick={() => setFilter('all')} label={`${t('All')} (${entries.length})`} />
        {(Object.keys(TYPE_META) as SourceType[]).map((type) => {
          const count = entries.filter((e) => e.source_type === type).length
          return (
            <FilterPill
              key={type}
              active={filter === type}
              onClick={() => setFilter(type)}
              label={`${t(TYPE_META[type].label)} (${count})`}
            />
          )
        })}
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>
      ) : visible.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-lg">
          <BookOpen className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-500 mb-3">{t('No entries yet. Start by adding an FAQ or policy.')}</p>
          <button onClick={() => setShowNew(true)} className="text-sm text-primary-600 hover:underline">
            {t('Add your first entry')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((e) => (
            <EntryCard
              key={e.id}
              entry={e}
              onEdit={() => setEditing(e)}
              onDelete={() => remove(e)}
              onToggle={() => toggleActive(e)}
            />
          ))}
        </div>
      )}

      {(showNew || editing) && (
        <EntryModal
          entry={editing}
          onClose={() => { setShowNew(false); setEditing(null) }}
          onSaved={() => { setShowNew(false); setEditing(null); load() }}
        />
      )}

      {showBulk && (
        <BulkImportModal
          onClose={() => setShowBulk(false)}
          onDone={() => { setShowBulk(false); load() }}
        />
      )}
    </div>
  )
}

function FilterPill({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1 rounded-full text-xs ${active ? 'bg-primary-600 text-white' : 'text-gray-600 bg-gray-100 hover:bg-primary-700'}`}
    >
      {label}
    </button>
  )
}

function EntryCard({ entry, onEdit, onDelete, onToggle }: { entry: Entry; onEdit: () => void; onDelete: () => void; onToggle: () => void }) {
  const { t } = useI18n()
  const meta = TYPE_META[entry.source_type]
  const Icon = meta.icon
  return (
    <div className={`border rounded-lg p-4 ${entry.is_active ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-200 opacity-60'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded border ${meta.color}`}>
              <Icon className="w-3 h-3" />
              {t(meta.label)}
            </span>
            {!entry.is_active && <span className="text-xs text-gray-400">{t('disabled')}</span>}
            {(entry.metadata?.total_chunks || 1) > 1 && (
              <span className="text-xs text-gray-400">{t('{count} chunks', { count: entry.metadata.total_chunks ?? 1 })}</span>
            )}
          </div>
          {entry.title && <h3 className="font-medium text-gray-900 text-sm mb-1">{entry.title}</h3>}
          {entry.source_type === 'kb_faq' && entry.metadata?.question && (
            <p className="text-sm text-gray-700 mb-1"><span className="font-medium">{t('Q:')}</span> {entry.metadata.question}</p>
          )}
          <p className="text-sm text-gray-600 line-clamp-2">{entry.answer_text}</p>
        </div>
        <div className="flex flex-col gap-1 flex-shrink-0">
          <button onClick={onToggle} className="p-1.5 text-gray-400 hover:text-primary-600 rounded" title={entry.is_active ? t('Disable') : t('Enable')}>
            <Power className="w-4 h-4" />
          </button>
          <button onClick={onEdit} className="p-1.5 text-gray-400 hover:text-blue-600 rounded" title={t('Edit')}>
            <Edit3 className="w-4 h-4" />
          </button>
          <button onClick={onDelete} className="p-1.5 text-gray-400 hover:text-red-600 rounded" title={t('Delete')}>
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

function BulkImportModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useI18n()
  const [mode, setMode] = useState<'ai_extract' | 'as_is'>('ai_extract')
  const [sourceType, setSourceType] = useState<SourceType>('kb_custom')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ created: number; total: number; preview: any[]; failures: string[] } | null>(null)

  const submit = async () => {
    if (text.trim().length < 20) { setError(t('Paste at least 20 characters')); return }
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetch('/api/copilot/knowledge/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          mode,
          source_type: mode === 'as_is' ? sourceType : undefined,
          title: mode === 'as_is' && title.trim() ? title.trim() : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) { setError(t(data.error || 'Import failed')); return }
      setResult({ created: data.created, total: data.total, preview: data.preview || [], failures: data.failures || [] })
    } catch (e: any) {
      setError(t(e?.message || 'Network error'))
    } finally {
      setBusy(false)
    }
  }

  const done = () => { onDone() }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="px-5 py-3 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-primary-600" />
            {t('Bulk import knowledge')}
          </h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {!result && (
            <>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">{t('Mode')}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setMode('ai_extract')}
                    className={`text-left p-3 rounded-lg border text-sm ${mode === 'ai_extract' ? 'bg-primary-50 border-primary-300 ring-2 ring-primary-200' : 'border-gray-200 hover:bg-gray-50'}`}
                  >
                    <div className="font-medium text-gray-900 mb-0.5 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-primary-600" />
                      {t('AI-structured')}
                    </div>
                    <p className="text-xs text-gray-500 leading-tight">
                      {t('Claude splits the text into typed entries (FAQ / policy / tour / other).')}
                    </p>
                  </button>
                  <button
                    onClick={() => setMode('as_is')}
                    className={`text-left p-3 rounded-lg border text-sm ${mode === 'as_is' ? 'bg-primary-50 border-primary-300 ring-2 ring-primary-200' : 'border-gray-200 hover:bg-gray-50'}`}
                  >
                    <div className="font-medium text-gray-900 mb-0.5">{t('As a single entry')}</div>
                    <p className="text-xs text-gray-500 leading-tight">
                      {t('Stores the whole paste as one entry of the type you choose. Still auto-chunked.')}
                    </p>
                  </button>
                </div>
              </div>

              {mode === 'as_is' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">{t('Type')}</label>
                    <select
                      value={sourceType}
                      onChange={(e) => setSourceType(e.target.value as SourceType)}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg"
                    >
                      <option value="kb_custom">{t('Other')}</option>
                      <option value="kb_faq">{t('FAQ')}</option>
                      <option value="kb_policy">{t('Policy')}</option>
                      <option value="kb_tour">{t('Tour')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">{t('Title (optional)')}</label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={t('Short label')}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">{t('Content')}</label>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={14}
                  placeholder={t('Paste FAQs, policies, tour descriptions, or any business knowledge here…')}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg font-mono resize-y"
                />
                <p className="text-xs text-gray-400 mt-1">
                  {mode === 'ai_extract'
                    ? t('Claude will detect FAQs, policies, and tour blocks automatically.')
                    : t('Long content will be split into retrieval chunks automatically.')}
                </p>
              </div>

              {error && <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded p-2">{error}</div>}
            </>
          )}

          {result && (
            <div className="space-y-3">
              <div className="rounded-lg bg-green-50 border border-green-200 p-3 text-sm">
                <p className="text-green-800 font-medium mb-0.5">
                  {t('Imported {count} of {total} entries.', { count: result.created, total: result.total })}
                </p>
                {result.failures.length > 0 && (
                  <p className="text-xs text-amber-700">
                    {t('{count} chunks failed — you can review and re-import those manually.', { count: result.failures.length })}
                  </p>
                )}
              </div>
              {result.preview.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-gray-700 mb-2">{t('Preview')}</p>
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {result.preview.map((p: any, idx: number) => (
                      <div key={idx} className="border border-gray-200 rounded-lg p-3">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs uppercase tracking-wide text-primary-700 bg-primary-50 border border-primary-100 rounded-full px-1.5 py-0.5">
                            {p.source_type === 'kb_custom' ? t('Custom') : t(TYPE_META[p.source_type as SourceType]?.label ?? p.source_type)}
                          </span>
                          {p.title && <span className="text-sm font-medium text-gray-900 truncate">{p.title}</span>}
                        </div>
                        {p.question && <p className="text-xs text-gray-600"><span className="font-medium">{t('Q:')}</span> {p.question}</p>}
                        <p className="text-xs text-gray-500 mt-1">{p.preview}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-gray-200 flex items-center justify-end gap-2">
          {result ? (
            <button
              onClick={done}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700"
            >
              <Check className="w-3.5 h-3.5" />
              {t('Done')}
            </button>
          ) : (
            <>
              <button onClick={onClose} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">
                {t('Cancel')}
              </button>
              <button
                onClick={submit}
                disabled={busy || text.trim().length < 20}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 disabled:opacity-50"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                {busy ? (mode === 'ai_extract' ? t('Extracting…') : t('Importing…')) : t('Import')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function EntryModal({ entry, onClose, onSaved }: { entry: Entry | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n()
  const isEdit = !!entry
  const [sourceType, setSourceType] = useState<SourceType>(entry?.source_type || 'kb_faq')
  const [title, setTitle] = useState(entry?.title || '')
  const [question, setQuestion] = useState(entry?.metadata?.question || '')
  const [content, setContent] = useState(entry?.answer_text || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (!content.trim()) { setError(t('Content is required')); return }
    if (sourceType === 'kb_faq' && !question.trim()) { setError(t('Question is required for FAQ')); return }
    setSaving(true)
    setError(null)
    try {
      const url = isEdit ? `/api/copilot/knowledge/${entry!.id}` : '/api/copilot/knowledge'
      const method = isEdit ? 'PATCH' : 'POST'
      const body: Record<string, any> = { content, title: title || null }
      if (!isEdit) body.source_type = sourceType
      if (sourceType === 'kb_faq') body.question = question
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok || !data.success) { setError(t(data.error || 'Save failed')); setSaving(false); return }
      onSaved()
    } catch (e: any) {
      setError(t(e?.message || 'Network error'))
      setSaving(false)
    }
  }

  const meta = TYPE_META[sourceType]

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="px-5 py-3 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">{isEdit ? t('Edit entry') : t('Add knowledge entry')}</h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {!isEdit && (
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">{t('Type')}</label>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(TYPE_META) as SourceType[]).map((type) => {
                  const m = TYPE_META[type]
                  const Icon = m.icon
                  return (
                    <button
                      key={type}
                      onClick={() => setSourceType(type)}
                      className={`text-left p-3 rounded-lg border text-sm ${sourceType === type ? `${m.color} ring-2 ring-primary-300` : 'border-gray-200 hover:bg-gray-50'}`}
                    >
                      <div className="flex items-center gap-2 font-medium mb-0.5">
                        <Icon className="w-4 h-4" />
                        {t(m.label)}
                      </div>
                      <p className="text-xs text-gray-500 leading-tight">{t(m.hint)}</p>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">{t('Title (optional)')}</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={sourceType === 'kb_tour' ? t('e.g. Pyramids Day Tour') : sourceType === 'kb_policy' ? t('e.g. Cancellation Policy') : t('A short label')}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>

          {sourceType === 'kb_faq' && (
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">{t('Question')}</label>
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t('What customers typically ask')}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">
              {sourceType === 'kb_faq' ? t('Answer') : t('Content')}
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={sourceType === 'kb_faq' ? t('How the copilot should answer') : t(meta.hint)}
              rows={10}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 font-mono"
            />
            <p className="text-xs text-gray-400 mt-1">
              {t('Long content is automatically split into chunks for better retrieval.')}
            </p>
          </div>

          {error && <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded p-2">{error}</div>}
        </div>

        <div className="px-5 py-3 border-t border-gray-200 flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">{t('Cancel')}</button>
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? t('Saving…') : isEdit ? t('Save changes') : t('Add entry')}
          </button>
        </div>
      </div>
    </div>
  )
}
