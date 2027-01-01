'use client'

// Step 1: whose prices, and the file or the message they came in.

import { useState } from 'react'
import Link from 'next/link'
import { FileText, Loader2, MessageSquareText, Upload } from 'lucide-react'
import { MAX_CONTRACT_BYTES } from '@/lib/supplier-contracts'
import { MAX_MESSAGE_CHARS } from '@/lib/rates/sheet-reader/limits'
import type { Place } from '@/lib/rates/sheet-reader/cruise-sheet'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { msg } from '@/lib/i18n/core'
import { Field, INPUT, Notice, PLAIN, PRIMARY, Section } from './ui'
import { useI18n } from '@/components/i18n/LanguageProvider'

const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

export type SheetOriginal = { file: File } | { message: string }

/** A supplier's answer to a rate request (/api/rate-requests/[id]/reply). */
export interface SupplierReply {
  request_id: string; supplier_id: string | null; supplier_name: string; reference: string
  email_id: string | null; text: string; files: Array<{ index: number; name: string; type: string }>
}

export function SheetSource({ reply, place, suppliers, supplierId, onSupplier, reading, error, onRead }: {
  /** Set when the prices came as an answer to a rate request. */
  reply: SupplierReply | null
  place: Place
  suppliers: Array<{ id: string; name: string }> | null
  supplierId: string
  onSupplier: (id: string) => void
  reading: boolean
  error: string
  onRead: (original: SheetOriginal) => void
}) {
  const { t } = useI18n()
  const [way, setWay] = useState<'file' | 'message'>(reply ? 'message' : 'file')
  const [file, setFile] = useState<File | null>(null)
  const [message, setMessage] = useState(reply?.text ?? '')
  const [fetching, setFetching] = useState<number | null>(null)
  const [refused, setRefused] = useState('')

  const choose = (f: File | undefined) => {
    if (!f) return
    const why = !TYPES.includes(f.type) ? msg('Use a PDF, JPG, PNG or WebP file.') : f.size > MAX_CONTRACT_BYTES ? msg('This file is over 20 MB.') : ''
    setRefused(why)
    setFile(why ? null : f)
  }
  const readable = reply?.email_id ? reply.files.filter(f => TYPES.includes(f.type)) : []
  const takeFile = async (f: SupplierReply['files'][number]) => {
    setFetching(f.index)
    setRefused('')
    try {
      const res = await fetch(`/api/email/attachments?messageId=${reply!.email_id}&index=${f.index}`)
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || msg('The file could not be fetched.'))
      setWay('file')
      choose(new File([await res.blob()], f.name, { type: f.type }))
    } catch (e) {
      setRefused(e instanceof Error ? e.message : msg('The file could not be fetched.'))
      setWay('file')
    } finally { setFetching(null) }
  }
  const ready = !!supplierId && !reading && (way === 'file' ? !!file : !!message.trim() && message.length <= MAX_MESSAGE_CHARS)
  const tab = (on: boolean) => `inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium ${on ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`

  return (
    <div className="mx-auto max-w-2xl">
      <Section title={t('Which prices?')} hint={t('AI copies the prices into a table. You check them beside the original, and nothing is saved until you say so.')}>
        <div className="space-y-4">
          {reply && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-gray-800">
              <p>{t('From {supplier}’s answer to your rate request {reference}.', { supplier: reply.supplier_name, reference: reply.reference })}</p>
              {readable.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-gray-600">{t('They attached:')}</span>
                  {readable.map(f => (
                    <button key={f.index} type="button" disabled={reading || fetching !== null} onClick={() => takeFile(f)} className={`${PLAIN} max-w-full`}>
                      {fetching === f.index ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}<span className="truncate">{t('Use {file}', { file: f.name })}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <Field label={t('Supplier')}>
            <select value={supplierId} onChange={e => onSupplier(e.target.value)} disabled={reading || !suppliers} className={`${INPUT} w-full`}>
              <option value="">{suppliers ? t('Choose the supplier') : t('Loading…')}</option>
              {suppliers?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          {suppliers?.length === 0 && (
            <p className="text-sm text-gray-600"><SentenceWith text={place === 'hotel' ? t('You have no hotel suppliers yet. {link}.') : t('You have no cruise suppliers yet. {link}.')} parts={{ link: <Link href={`/suppliers?type=${place}`} className="font-medium text-primary-700 underline">{t('Add one first')}</Link> }} /></p>
          )}
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
            <button type="button" aria-pressed={way === 'file'} disabled={reading} onClick={() => setWay('file')} className={tab(way === 'file')}><FileText className="h-4 w-4" />{t('PDF or picture')}</button>
            <button type="button" aria-pressed={way === 'message'} disabled={reading} onClick={() => setWay('message')} className={tab(way === 'message')}><MessageSquareText className="h-4 w-4" />{t('Message')}</button>
          </div>
          {way === 'file' ? (
            <label
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); if (!reading) choose(e.dataTransfer.files[0]) }}
              className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-gray-300 px-4 py-8 text-center focus-within:border-primary-500 hover:border-primary-400"
            >
              <Upload className="h-6 w-6 text-gray-400" />
              <span className="max-w-full break-words text-sm font-medium text-gray-900">{file ? file.name : t('Choose a file, or drop it here')}</span>
              <span className="text-xs text-gray-500">{t('PDF, JPG, PNG or WebP, up to 20 MB')}</span>
              <input type="file" aria-label={t('Rate sheet file')} accept={TYPES.join(',')} disabled={reading} className="sr-only" onChange={e => { choose(e.target.files?.[0]); e.target.value = '' }} />
            </label>
          ) : (
            <Field label={t('The supplier’s email or WhatsApp message')}>
              <textarea value={message} onChange={e => setMessage(e.target.value)} rows={9} disabled={reading} dir="auto" placeholder={t('Paste the whole message, with the dates and the name')}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-primary-500" />
            </Field>
          )}
          {way === 'message' && message.length > MAX_MESSAGE_CHARS && <Notice tone="red">{t('This message is too long. Paste only the part with the prices.')}</Notice>}
          {way === 'file' && refused && <Notice tone="red">{t(refused)}</Notice>}
          {error && <Notice tone="red">{t(error)}</Notice>}
          <button type="button" disabled={!ready} onClick={() => onRead(way === 'file' ? { file: file! } : { message })} className={`${PRIMARY} w-full`}>
            {reading ? <><Loader2 className="h-4 w-4 animate-spin" />{t('Reading the prices…')}</> : t('Read the prices')}
          </button>
          {reading && <p role="status" className="text-center text-sm text-gray-500">{t('A long sheet can take a few minutes. Keep this page open.')}</p>}
        </div>
      </Section>
    </div>
  )
}
