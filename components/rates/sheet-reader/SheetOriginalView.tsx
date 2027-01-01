'use client'

import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import type { SheetOriginal } from './SheetSource'
import { useI18n } from '@/components/i18n/LanguageProvider'

/** The supplier's own document, beside what was read from it. */
export function SheetOriginalView({ original }: { original: SheetOriginal }) {
  const { t } = useI18n()
  const file = 'file' in original ? original.file : null
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  const [open, setOpen] = useState(false)

  return (
    <div className="rounded-xl border border-gray-200 bg-white xl:flex xl:h-full xl:flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <h2 className="truncate text-sm font-semibold text-gray-900">{file ? file.name : t('The message')}</h2>
        <div className="flex shrink-0 items-center gap-3 text-sm font-medium text-primary-700">
          {url && <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline"><ExternalLink className="h-3.5 w-3.5" />{t('Open')}</a>}
          <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="hover:underline xl:hidden">{open ? t('Hide') : t('Show', undefined, 'pager')}</button>
        </div>
      </div>
      <div className={`${open ? '' : 'hidden'} h-[70vh] overflow-auto border-t border-gray-200 xl:block xl:h-auto xl:min-h-0 xl:flex-1`}>
        {!file ? <p dir="auto" className="whitespace-pre-wrap break-words p-4 text-sm text-gray-800">{(original as { message: string }).message}</p>
          : !url ? null
            : file.type === 'application/pdf' ? <iframe src={url} title={t('The supplier’s rate sheet')} className="h-full w-full" />
              // eslint-disable-next-line @next/next/no-img-element -- a file on this computer, not a served picture
              : <img src={url} alt={t('The supplier’s rate sheet')} className="w-full" />}
      </div>
    </div>
  )
}
