'use client'

// The page around the checking step: the upload, the original beside the
// table, what was saved, and the Save button.

import { useEffect, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, Loader2, RotateCcw, type LucideIcon } from 'lucide-react'
import RatePageHeader, { RATE_HEADER_BUTTON, RateHeaderLink } from '@/components/rates/RatePageHeader'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { needsChoice, type PlannedCore } from '@/lib/rates/sheet-reader/plan-core'
import { SheetOriginalView } from './SheetOriginalView'
import { SheetSource, type SheetOriginal } from './SheetSource'
import { readyToSave, type useSheetReader } from './useSheetReader'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { Notice, PRIMARY } from './ui'
import { useI18n } from '@/components/i18n/LanguageProvider'

export function ReaderFrame({ reader, plan, icon, title, onRead, onSave, children }: {
  reader: Pick<ReturnType<typeof useSheetReader>, 'place' | 'today' | 'suppliers' | 'supplierId' | 'setSupplierId' | 'original' | 'choices' | 'busy' | 'error' | 'results' | 'kept' | 'top' | 'reply' | 'keepOriginal' | 'clear'>
  plan: PlannedCore[]
  icon: LucideIcon
  /** "Nile cruises", "Hotels" */
  title: string
  onRead: (from: SheetOriginal) => void
  onSave: () => void
  /** The checking and comparing steps; null before a sheet is read. */
  children: ReactNode
}) {
  const { t, tn } = useI18n()
  const { place, today, suppliers, supplierId, original, choices, busy, error, results, kept, top, keepOriginal } = reader
  const dialog = useConfirmDialog()
  const ready = readyToSave(plan, choices, today)
  const waiting = plan.filter(r => !r.blocked).flatMap(r => r.periods).filter(p => needsChoice(p, choices)).length
  const notReady = plan.flatMap(r => (r.blocked ? r.periods : r.periods.filter(p => p.offer.problems.length))).length

  const unsaved = !!children && ready.length > 0
  useEffect(() => {
    if (!unsaved) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  const startAgain = async () => {
    if (unsaved && !(await dialog.confirm({ title: t('Start again?'), message: t('The prices you have not saved will be lost.'), confirmText: t('Start again'), variant: 'warning' }))) return
    reader.clear()
  }

  const savedCount = results?.filter(r => !r.error).length ?? 0
  const failed = results?.filter(r => r.error) ?? []
  const supplier = suppliers?.find(s => s.id === supplierId)
  const home = `/rates/${place}s`

  return (
    <div ref={top} className="min-h-screen bg-gray-50">
      <RatePageHeader icon={icon} title={t('Read a rate sheet')} subtitle={children && supplier ? supplier.name : title}
        extra={<>
          {children && <button type="button" onClick={startAgain} disabled={!!busy} className={RATE_HEADER_BUTTON}><RotateCcw className="h-4 w-4" />{t('Start again')}</button>}
          <RateHeaderLink href={home} icon={ArrowLeft}>{place === 'hotel' ? t('Hotels') : t('Cruises')}</RateHeaderLink>
        </>} />

      {!children || !original ? (
        <div className="px-4 py-6 lg:px-6">
          <SheetSource key={reader.reply?.request_id ?? 'own'} reply={reader.reply} place={place} suppliers={suppliers} supplierId={supplierId} onSupplier={reader.setSupplierId} reading={busy === 'reading'} error={error} onRead={onRead} />
        </div>
      ) : (
        <>
          <div className="space-y-4 px-4 py-4 lg:px-6">
            {error && <Notice tone="red">{t(error)}</Notice>}
            {savedCount > 0 && (
              <Notice tone="green">
                {tn(savedCount, { one: '{count} rate saved.', other: '{count} rates saved.' })} <Link href={home} className="font-medium underline">{place === 'hotel' ? t('See your hotels') : t('See your cruises')}</Link>
                {kept === 'kept' && <> · <SentenceWith text={t('The original is in the {documents}.')} parts={{ documents: <Link href={`/suppliers?supplier=${supplierId}&tab=documents`} className="font-medium underline">{t('supplier’s Documents')}</Link> }} /></>}
              </Notice>
            )}
            {kept === 'failed' && <Notice tone="amber">{t('The prices are saved, but the original could not be kept in the supplier’s Documents.')} <button type="button" onClick={keepOriginal} className="font-medium underline">{t('Try again')}</button></Notice>}
            {failed.length > 0 && <Notice tone="red"><p className="font-medium">{tn(failed.length, { one: '{count} rate was not saved', other: '{count} rates were not saved' })}</p><ul className="mt-1 list-disc pl-5">{failed.map(f => <li key={f.key}>{f.label}: {t(f.error)}</li>)}</ul></Notice>}
            <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div className="xl:sticky xl:top-4 xl:h-[calc(100vh-7rem)]"><SheetOriginalView original={original} /></div>
              <fieldset disabled={busy === 'saving'} className="min-w-0 space-y-4">{children}</fieldset>
            </div>
          </div>
          <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 bg-white px-4 py-3 lg:px-6">
            <p className="text-sm text-gray-600" role="status">
              {ready.length ? <b className="font-semibold text-gray-900">{t('{prices} in {rates} to save', {
              prices: tn(ready.reduce((n, x) => n + x.periods.length, 0), { one: '{count} price', other: '{count} prices' }),
              rates: tn(ready.length, { one: '{count} rate', other: '{count} rates' }),
            })}</b> : t('Nothing to save yet')}
              {waiting > 0 && ` · ${t('{count} waiting for your choice', { count: waiting })}`}{notReady > 0 && ` · ${t('{count} not ready', { count: notReady })}`}
            </p>
            <button type="button" onClick={onSave} disabled={!!busy || !ready.length} className={PRIMARY}>{busy === 'saving' ? <><Loader2 className="h-4 w-4 animate-spin" />{t('Saving…')}</> : t('Save to your rates')}</button>
          </div>
        </>
      )}
    </div>
  )
}
