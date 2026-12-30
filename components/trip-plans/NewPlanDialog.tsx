'use client'

// ============================================
// New plan: from a conversation, or empty
// ============================================
// Paste what the customer wrote, or add a photo, PDF or Word file, or both.
// A file is read to text first; the text then goes to /trip-plans/new, where
// the AI reads the days (no rates, no prices) and the plan opens.

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Loader2, Sparkles, Upload, X } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import ClientField, { type PlanClient } from '@/components/trip-plans/ClientField'
import { stashConversation, toUrlBase64 } from '@/lib/grid-handoff'
import { ACCEPTED_EXTENSIONS, fileProblem, fileToBase64, formatFileSize, readFileText } from '@/lib/ai/file-text'

/** Shorter than this, the reading is skipped (see /trip-plans/new). */
const MIN_TEXT = 10

export default function NewPlanDialog({ onClose, onEmpty, startingEmpty }: {
  onClose: () => void
  /** The client chosen in the dialog goes with the empty plan too. */
  onEmpty: (client: PlanClient | null) => void
  startingEmpty: boolean
}) {
  const router = useRouter()
  const { t } = useI18n()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [client, setClient] = useState<PlanClient | null>(null)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busy = reading || startingEmpty

  const pickFile = (f: File | undefined) => {
    if (!f) return
    const problem = fileProblem(f)
    setError(problem && t(problem))
    if (!problem) setFile(f)
  }

  const write = async () => {
    setReading(true)
    setError(null)
    try {
      const fromFile = file ? await readFileText({ name: file.name, type: file.type, size: file.size, data: await fileToBase64(file) }) : ''
      const all = [text.trim(), fromFile.trim()].filter(Boolean).join('\n\n')
      const handoff = stashConversation(all)
      const params = new URLSearchParams(handoff ? { handoff, source: 'manual' } : { conversation: toUrlBase64(all), encoded: 'base64', source: 'manual' })
      if (client?.id) params.set('clientId', client.id)
      if (client?.name) params.set('clientName', client.name)
      router.push(`/trip-plans/new?${params.toString()}`)
    } catch (e) {
      setError(t((e as Error).message || 'The file could not be read. Please try again.'))
      setReading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-start justify-center p-4 pt-16 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-xl" role="dialog" aria-modal="true" aria-label={t('New plan')}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900">{t('New plan')}</h2>
          <button onClick={onClose} disabled={busy} aria-label={t('Close')} className="text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <h3 className="text-sm font-medium text-gray-900">{t('From a conversation')}</h3>
            <p className="text-xs text-gray-500 mt-0.5">{t('The AI reads what the customer wants and writes the days. No price is looked up.')}</p>
          </div>
          <label className="block">
            <span className="block text-xs font-medium text-gray-600 mb-1">{t('Conversation or request')}</span>
            <textarea value={text} onChange={e => setText(e.target.value)} rows={8} disabled={busy} autoFocus
              placeholder={t('Paste the messages, email or notes here')}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
          </label>
          <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!busy) pickFile(e.dataTransfer.files[0]) }}>
            <input ref={input} type="file" accept={ACCEPTED_EXTENSIONS} className="hidden" aria-label={t('Photo, PDF or Word file')}
              onChange={e => { pickFile(e.target.files?.[0]); e.target.value = '' }} />
            {file ? (
              <div className="flex items-center gap-2 px-3 py-2 text-sm border border-gray-200 rounded-lg">
                <FileText className="w-4 h-4 text-gray-500 shrink-0" />
                <span className="truncate">{file.name}</span>
                <span className="text-xs text-gray-500 shrink-0">{formatFileSize(file.size)}</span>
                <button type="button" onClick={() => setFile(null)} disabled={busy} aria-label={t('Remove the file')} className="ml-auto text-gray-400 hover:text-gray-700"><X className="w-4 h-4" /></button>
              </div>
            ) : (
              <button type="button" onClick={() => input.current?.click()} disabled={busy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm text-gray-600 border border-dashed border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">
                <Upload className="w-4 h-4" /> {t('Add a photo, PDF or Word file')}
              </button>
            )}
          </div>
          <ClientField value={client} disabled={busy} onChange={setClient} />
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-gray-200 bg-gray-50 rounded-b-xl">
          <button onClick={() => onEmpty(client)} disabled={busy} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50">
            {startingEmpty && <Loader2 className="w-4 h-4 animate-spin" />} {t('Start an empty plan')}
          </button>
          <button onClick={write} disabled={busy || (!file && text.trim().length < MIN_TEXT)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50">
            {reading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} {reading && file ? t('Reading the file…') : t('Write the plan')}
          </button>
        </div>
      </div>
    </div>
  )
}
