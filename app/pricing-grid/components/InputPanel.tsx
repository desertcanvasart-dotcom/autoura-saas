'use client'

import { useState, useRef } from 'react'
import BlockPicker from '@/components/day-blocks/BlockPicker'
import type { GridBlock } from '@/lib/day-blocks/grid-apply'
import { PACKAGE_TYPE_CONFIGS, type AirportChoice, type PackageType } from '@/lib/package-types'
import { Plus, FileText, Upload, Loader2, X, File, Image, FileSpreadsheet, Map } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { ACCEPTED_EXTENSIONS, fileProblem, fileToBase64, formatFileSize, readFileText, type UploadedFile } from '@/lib/ai/file-text'
import { msg } from '@/lib/i18n/core'
import { useConfirmDialog } from '@/components/ConfirmDialog'

function getFileIcon(type: string) {
  if (type === 'application/pdf') return <File className="w-4 h-4 text-red-500" />
  if (type.startsWith('image/')) return <Image className="w-4 h-4 text-blue-500" />
  return <FileSpreadsheet className="w-4 h-4 text-primary-500" />
}

// ============================================
// COMPONENT
// ============================================

interface InputPanelProps {
  onParseDays: (text: string) => Promise<void>
  /** "Plan first": the text becomes a trip plan, the days with no price
   *  (docs/plans/TRIP-PLAN-FIRST.md), instead of being priced here. */
  onPlanFirst?: (text: string) => void
  onAddDay: () => void
  /** The agency's day blocks: add a day from one. */
  blocks?: GridBlock[]
  onAddDayFromBlock?: (block: GridBlock) => void
  onLoadItinerary: (itineraryId: string) => Promise<unknown>
  /** A trip is being opened or saved: nothing here may change the days. */
  isBusy?: boolean
  onClearAll?: () => void
  isParsing: boolean
  hasDays?: boolean
  /** What the customer is buying. Lives HERE, above Paste/Upload/Load, so it
   *  is chosen before any text reaches the AI — the parser is told what the
   *  package excludes, the completeness gate stops demanding components the
   *  product does not sell, and the value is saved onto the itinerary. */
  packageType: PackageType
  onPackageTypeChange: (p: PackageType) => void
  /** The trip starts / ends at the airport: on any package. */
  airport: AirportChoice
  onAirportChange: (end: keyof AirportChoice, on: boolean) => void
  /** The agency's itinerary format, written with its own rate names: text
   *  in it is read by name, without the AI (structured-itinerary.ts). */
  formatTemplate?: () => string
  /** Every name the format accepts, by line. */
  namesList?: () => string
}

export default function InputPanel({ onParseDays, onPlanFirst, onAddDay, blocks, onAddDayFromBlock, onLoadItinerary, onClearAll, isParsing, isBusy = false, hasDays, packageType, onPackageTypeChange, airport, onAirportChange, formatTemplate, namesList }: InputPanelProps) {
  const { t } = useI18n()
  const [text, setText] = useState('')
  const [showPaste, setShowPaste] = useState(false)
  const [itineraryId, setItineraryId] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null)
  const [isExtracting, setIsExtracting] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { confirm } = useConfirmDialog()

  // --- File Validation & Selection ---
  const handleFileSelect = async (files: FileList) => {
    setUploadError(null)
    const file = files[0] // Single file for pricing grid
    if (!file) return

    const problem = fileProblem(file)
    if (problem) { setUploadError(t(problem)); return }

    try {
      const base64 = await fileToBase64(file)
      setUploadedFile({ name: file.name, type: file.type, size: file.size, data: base64 })
    } catch {
      setUploadError(t('Failed to read file. Please try again.'))
    }
  }

  // --- Drag & Drop ---
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files.length > 0) handleFileSelect(e.dataTransfer.files)
  }
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true) }
  const handleDragLeave = () => setIsDragging(false)

  // --- Extract from file then parse ---
  const handleFileUpload = async (mode: 'price' | 'plan' = 'price') => {
    if (!uploadedFile) return
    setIsExtracting(true)
    setUploadError(null)

    try {
      // Extract the text via AI vision, then feed it to the parse pipeline.
      const rawText = await readFileText(uploadedFile)

      setUploadedFile(null)
      setIsExtracting(false)

      // Plan first: the file's text goes to a new trip plan, not to pricing.
      if (mode === 'plan' && onPlanFirst) { onPlanFirst(rawText); return }

      // This triggers the "Building your itinerary..." loading state
      await onParseDays(rawText)
      setOpened(false)
    } catch (err: any) {
      console.error('File upload error:', err)
      setUploadError(t(err.message || 'Failed to process file.'))
    } finally {
      setIsExtracting(false)
    }
  }

  const isWorking = isParsing || isExtracting || isBusy

  // With days on the screen this is done with: one line, opened when wanted.
  const [opened, setOpened] = useState(false)
  const folded = !!hasDays && !opened && !showPaste && !uploadedFile && !isExtracting && !uploadError
  const newQuote = async () => {
    const ok = await confirm({
      title: t('Start New Quote'),
      message: t('This will clear all days and reset the Quote Builder. Any unsaved changes will be lost.'),
      confirmText: t('New Quote'),
      cancelText: t('Cancel'),
      variant: 'warning',
    })
    if (ok) { setOpened(false); onClearAll?.() }
  }
  const plain = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-40'
  if (folded) {
    const ends = airport.pickup && airport.dropoff ? t('airport pick-up and drop-off') : airport.pickup ? t('airport pick-up') : airport.dropoff ? t('airport drop-off') : ''
    return (
      <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-gray-200 bg-white px-5 py-2">
        <p className="mr-auto text-sm text-gray-600">
          <span className="font-medium text-gray-900">{t(PACKAGE_TYPE_CONFIGS.find(p => p.slug === packageType)?.name ?? packageType)}</span>
          {ends && <>, {ends}</>}
        </p>
        <button type="button" onClick={() => setOpened(true)} disabled={isWorking} className={plain} title={t('Change the package, paste text, upload a file or open another trip')}>{t('Change or import')}</button>
        <button type="button" onClick={onAddDay} disabled={isWorking} className={plain}><Plus className="h-4 w-4" aria-hidden />{t('Add a day')}</button>
        {blocks && onAddDayFromBlock && (
          <BlockPicker blocks={blocks} onPick={onAddDayFromBlock} label={t('Day from block')} title={t('Add a day from one of your day blocks')} disabled={isWorking} />
        )}
        {onClearAll && <button type="button" onClick={newQuote} disabled={isWorking} className={plain}>{t('New quote')}</button>}
      </div>
    )
  }

  // No overflow-hidden on the panel: the Day from block list opens below it
  // and was cut off at its edge (2026-12-06). The coloured strips round their
  // own corners instead.
  return (
    <div className="bg-white border border-gray-200 rounded-xl mb-3">
      {hasDays && (
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-2">
          <span className="text-sm text-gray-600">{t('Text or a file read here replaces the days below.')}</span>
          <span className="flex items-center gap-1">
            {onClearAll && <button type="button" onClick={newQuote} disabled={isWorking} className={plain}>{t('New quote')}</button>}
            <button type="button" onClick={() => { setOpened(false); setShowPaste(false); setUploadedFile(null); setUploadError(null) }} disabled={isWorking} className={plain}>{t('Close')}</button>
          </span>
        </div>
      )}

      {/* Package Type — pick the product BEFORE pasting anything. The parse
          prompt, the scrub and the completeness gate all read it. The
          airport is ticked beside it, for any package. */}
      <div className="px-4 pt-3 pb-2.5 border-b border-gray-100">
        <div className="flex items-center gap-2 mb-1.5">
          <div className="text-sm font-medium text-gray-700">{t('Package type')}</div>
          <div className="text-xs text-gray-500">{t('— decides what each day must include')}</div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PACKAGE_TYPE_CONFIGS.map(pkg => (
            <button
              key={pkg.slug}
              type="button"
              onClick={() => onPackageTypeChange(pkg.slug)}
              title={t(pkg.description)}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg border transition-all ${
                packageType === pkg.slug
                  ? 'bg-primary-600 border-primary-600 text-white'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
              }`}
            >
              {t(pkg.name)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-gray-700">
          {([['pickup', msg('Airport pick-up')], ['dropoff', msg('Airport drop-off')]] as const).map(([end, label]) => (
            <label key={end} className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={airport[end]}
                disabled={isWorking}
                onChange={e => onAirportChange(end, e.target.checked)}
                className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              {t(label)}
            </label>
          ))}
          <span className="text-gray-400">{t('The trip starts or ends at the airport. Works with any package.')}</span>
        </div>
      </div>

      {/* Action Bar — three modes */}
      <div className="flex flex-col divide-y divide-gray-100 md:flex-row md:items-stretch md:divide-x md:divide-y-0">

        {/* Mode 1: Paste Text */}
        <div className="flex-1 px-4 py-2.5">
          <div className="text-sm font-medium text-gray-700 mb-1.5">{t('From text')}</div>
          <button
            type="button"
            onClick={() => { setShowPaste(!showPaste); setUploadedFile(null); setUploadError(null) }}
            disabled={isWorking}
            className={`flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors w-full justify-center ${
              showPaste
                ? 'bg-blue-100 text-blue-700 border border-blue-300'
                : 'bg-primary-600 text-white hover:bg-primary-700'
            } disabled:opacity-50`}
          >
            <FileText className="w-4 h-4" />
            {t('Paste text')}
          </button>
        </div>

        {/* Mode 2: Upload File */}
        <div className="flex-1 px-4 py-2.5">
          <div className="text-sm font-medium text-gray-700 mb-1.5">{t('From a file')}</div>
          <div
            className={`relative flex items-center justify-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              isDragging
                ? 'bg-green-100 text-green-700 border-2 border-green-400 border-dashed'
                : uploadedFile
                  ? 'bg-green-50 text-green-700 border border-green-300'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200'
            } ${isWorking ? 'opacity-50 pointer-events-none' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => !isWorking && fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleFileSelect(e.target.files)
                e.target.value = ''
              }}
            />
            {uploadedFile ? (
              <>
                {getFileIcon(uploadedFile.type)}
                <span className="truncate max-w-[120px]">{uploadedFile.name}</span>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setUploadedFile(null); setUploadError(null) }}
                  className="p-0.5 hover:bg-green-200 rounded"
                >
                  <X className="w-3 h-3" />
                </button>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                {isDragging ? t('Drop here') : t('PDF, Image, DOCX')}
              </>
            )}
          </div>
        </div>

        {/* Mode 3: Load / Build */}
        <div className="flex-1 px-4 py-2.5">
          <div className="text-sm font-medium text-gray-700 mb-1.5">{t('From a trip, or by hand')}</div>
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={itineraryId}
              onChange={(e) => setItineraryId(e.target.value)}
              placeholder={t('Itinerary ID...')}
              className="flex-1 min-w-0 px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-primary-200 transition-all"
            />
            <button
              type="button"
              aria-label={t('Open this trip')}
              title={t('Open this trip')}
              onClick={() => { if (itineraryId) { setOpened(false); void onLoadItinerary(itineraryId) } }}
              disabled={!itineraryId || isWorking}
              className="flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onAddDay}
              disabled={isWorking}
              aria-label={t('Add a day')}
              title={t('Add a day')}
              className="flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium border-2 border-dashed border-gray-300 text-gray-600 rounded-lg hover:border-gray-400 hover:text-gray-700 transition-colors disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
            </button>
            {blocks && onAddDayFromBlock && (
              <BlockPicker blocks={blocks} onPick={onAddDayFromBlock} label={t('Day from block')} title={t('Add a day from one of your day blocks')} disabled={isWorking} />
            )}
          </div>
        </div>
      </div>

      {/* Upload action bar — shown when file is selected */}
      {uploadedFile && (
        <div className="border-t border-gray-200 px-4 py-3 bg-green-50/50 last:rounded-b-xl flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            {getFileIcon(uploadedFile.type)}
            <span className="font-medium">{uploadedFile.name}</span>
            <span className="text-gray-400">({formatFileSize(uploadedFile.size)})</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setUploadedFile(null); setUploadError(null) }}
              className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              {t('Cancel')}
            </button>
            {onPlanFirst && (
              <button
                type="button"
                onClick={() => handleFileUpload('plan')}
                disabled={isExtracting}
                title={t('The days without a price. Agree them with the customer, then price.')}
                className="flex items-center gap-2 px-4 py-1.5 text-sm font-semibold border border-primary-300 text-primary-700 bg-white rounded-lg hover:bg-primary-50 disabled:opacity-50 transition-colors"
              >
                <Map className="w-4 h-4" /> {t('Plan first')}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleFileUpload('price')}
              disabled={isExtracting}
              className="flex items-center gap-2 px-4 py-1.5 text-sm font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
            >
              {isExtracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {isExtracting ? t('Extracting from file...') : t('Extract & Generate Quote')}
            </button>
          </div>
        </div>
      )}

      {/* Upload error */}
      {uploadError && (
        <div className="border-t border-red-200 px-4 py-2 bg-red-50 last:rounded-b-xl flex items-center justify-between">
          <span className="text-sm text-red-600">{uploadError}</span>
          <button type="button" onClick={() => setUploadError(null)} className="text-red-400 hover:text-red-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Paste Area — expands below the bar */}
      {showPaste && (
        <div className="border-t border-gray-200 px-4 py-3 bg-blue-50/30 last:rounded-b-xl">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            className="w-full px-3 py-2 text-sm border border-blue-200 rounded-lg resize-y focus:ring-2 focus:ring-blue-300 bg-white"
            placeholder={`${t('Paste WhatsApp conversation, email text, or itinerary description here...')}\n\n${t('The AI will parse it into days with services. Text in your itinerary format (Template) is read by name, without the AI.')}`}
            autoFocus
          />
          {formatTemplate && (
            <p className="mt-1 text-xs text-gray-600">
              {t('Writing it yourself? Use your format — each line names your own rates, so it is read exactly, without the AI.')}{' '}
              <button type="button" onClick={() => setText(formatTemplate())} className="font-medium text-blue-700 hover:underline">
                {t('Insert template')}
              </button>
              {namesList && (
                <>
                  {' · '}
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([namesList()], { type: 'text/plain' })
                      const url = URL.createObjectURL(blob)
                      const a = document.createElement('a')
                      a.href = url
                      a.download = 'itinerary-format-names.txt'
                      a.click()
                      URL.revokeObjectURL(url)
                    }}
                    className="font-medium text-blue-700 hover:underline"
                  >
                    {t('Download the names list')}
                  </button>
                </>
              )}
            </p>
          )}
          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={async () => {
                if (text.trim()) {
                  await onParseDays(text)
                  setText('')
                  setShowPaste(false)
                  setOpened(false)
                }
              }}
              disabled={isWorking || !text.trim()}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
            >
              {isParsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              {isParsing ? t('Parsing...') : t('Parse & Generate Quote')}
            </button>
            {onPlanFirst && (
              <button
                type="button"
                onClick={() => { if (text.trim()) { onPlanFirst(text); setText(''); setShowPaste(false) } }}
                disabled={isWorking || !text.trim()}
                title={t('The days without a price. Agree them with the customer, then price.')}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold border border-primary-300 text-primary-700 bg-white rounded-lg hover:bg-primary-50 disabled:opacity-50 transition-colors"
              >
                <Map className="w-4 h-4" /> {t('Plan first')}
              </button>
            )}
            <button
              type="button"
              onClick={() => { setShowPaste(false); setText('') }}
              className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              {t('Cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
