'use client'

import { useState, useRef } from 'react'
import { todayLocal } from '@/lib/today'
import { Download, Upload, FileText, AlertCircle, CheckCircle, X, Loader2 } from 'lucide-react'

import { showToast } from '@/app/contexts/ToastContext'
import { RATE_TABLE_CONFIGS } from '@/lib/bulk-rate-service'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { msg } from '@/lib/i18n/core'
import ToolbarMenu from '@/components/ToolbarMenu'
import type { ValidationError } from '@/lib/bulk-rate-service'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface BulkRateImportExportProps {
  tableName: string
  onImportComplete?: () => void // callback to refresh the list after import
}

interface ImportState {
  step: 'idle' | 'validating' | 'preview' | 'importing' | 'done' | 'error'
  fileName?: string
  csvData?: string
  preview?: {
    totalRows: number
    validRows: number
    invalidRows: number
    errors: ValidationError[]
    sampleData: Record<string, any>[]
    /** Valid, but probably not what was meant (cruise sheets). */
    warnings?: string[]
  }
  result?: {
    inserted: number
    updated: number
    exampleRowsSkipped: number
    errors: any[]
  }
  error?: string
}

export default function BulkRateImportExport({ tableName, onImportComplete }: BulkRateImportExportProps) {
  const { t, tn } = useI18n()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [exporting, setExporting] = useState(false)
  const [importState, setImportState] = useState<ImportState>({ step: 'idle' })
  const [showImportModal, setShowImportModal] = useState(false)

  const config = RATE_TABLE_CONFIGS[tableName]
  if (!config) return null

  // ============================================
  // EXPORT
  // ============================================

  // `template` fetches the headers plus one filled-in example row instead of
  // the data. It is the answer to the empty-table problem: exporting a table
  // with no rows yields a completely blank file, so the one moment somebody
  // most needs to know the format is the moment the export tells them nothing.
  // Hotels and cruises export ONE sheet: a row per dated rate period with the
  // property's details on each (lib/rates/rate-sheet.ts) — the same button.
  const handleExport = async (mode: 'export' | 'template' = 'export') => {
    setExporting(true)
    try {
      const qs = mode === 'template' ? `table=${tableName}&template=1` : `table=${tableName}`
      const res = await fetch(`/api/rates/bulk/export?${qs}`)
      if (!res.ok) {
        const err = await res.json()
        throw new Error(t(err.error || 'Export failed'))
      }

      // Get the CSV blob and trigger download
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = mode === 'template'
        ? `${tableName}_template.csv`
        : `${tableName}_export_${todayLocal()}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err: any) {
      console.error('Export failed:', err)
      showToast('error', t('Export failed: {reason}', { reason: t(err.message) }))
    } finally {
      setExporting(false)
    }
  }

  // ============================================
  // IMPORT
  // ============================================

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.name.endsWith('.csv')) {
      setImportState({ step: 'error', error: msg('Please select a CSV file') })
      setShowImportModal(true)
      return
    }

    const reader = new FileReader()
    reader.onload = async (event) => {
      const csvData = event.target?.result as string
      setImportState({ step: 'validating', fileName: file.name, csvData })
      setShowImportModal(true)

      // Dry run to validate
      try {
        const res = await fetch('/api/rates/bulk/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ table: tableName, csvData, dryRun: true }),
        })
        const data = await res.json()

        if (data.success) {
          setImportState({
            step: 'preview',
            fileName: file.name,
            csvData,
            preview: {
              totalRows: data.totalRows,
              validRows: data.validRows,
              invalidRows: data.invalidRows,
              errors: data.errors || [],
              sampleData: data.sampleData || [],
              warnings: data.warnings || [],
            },
          })
        } else {
          setImportState({
            step: 'error',
            fileName: file.name,
            error: data.error || msg('Validation failed'),
            preview: data.errors ? {
              totalRows: data.totalRows || 0,
              validRows: data.validRows || 0,
              invalidRows: data.invalidRows || 0,
              errors: data.errors || [],
              sampleData: [],
            } : undefined,
          })
        }
      } catch (err: any) {
        setImportState({
          step: 'error',
          fileName: file.name,
          error: err.message || msg('Failed to validate CSV'),
        })
      }
    }
    reader.readAsText(file)

    // Reset the input so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleConfirmImport = async () => {
    if (!importState.csvData) return

    setImportState(prev => ({ ...prev, step: 'importing' }))

    try {
      const res = await fetch('/api/rates/bulk/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table: tableName, csvData: importState.csvData, dryRun: false }),
      })
      const data = await res.json()

      if (data.success || (data.inserted > 0 || data.updated > 0)) {
        if (data.supplierLinksCleared > 0) {
          showToast('warning', tn(data.supplierLinksCleared, { one: "{count} rows named a supplier this workspace doesn't have — imported without the supplier link; set suppliers on them when convenient.", other: "{count} rows named a supplier this workspace doesn't have — imported without the supplier link; set suppliers on them when convenient." }))
        }
        // A named ship/hotel/train that could not be hung off a supplier —
        // almost always because the row carries no supplier. The rate lands;
        // the property link is a gap the operator can see and close.
        // An old one-row-per-hotel file never shrinks a hotel's/cruise's dated
        // periods; say which rows kept theirs, so nobody thinks the file won.
        if (data.periodsKept > 0) {
          showToast('info', tn(data.periodsKept, { one: "{count} rows kept their rate periods — this older file holds fewer periods than they have. Export CSV gives today's file, with every period.", other: "{count} rows kept their rate periods — this older file holds fewer periods than they have. Export CSV gives today's file, with every period." }))
        }
                if (data.propertyLinksUnresolved > 0) {
          showToast('warning', tn(data.propertyLinksUnresolved, { one: "{count} rows named a property that couldn't be linked — they need a supplier first; set it on those rows and re-import to link them.", other: "{count} rows named a property that couldn't be linked — they need a supplier first; set it on those rows and re-import to link them." }))
        }
        setImportState(prev => ({
          ...prev,
          step: 'done',
          result: {
            inserted: data.inserted || 0,
            updated: data.updated || 0,
            exampleRowsSkipped: data.exampleRowsSkipped || 0,
            errors: data.errors || [],
          },
        }))
        onImportComplete?.()
      } else {
        // A failed import must SAY WHY — the response carries per-batch/row
        // messages even when there is no top-level error (the FK-failure
        // case showed a bare "Import failed" and nothing else).
        const detail = (data.errors || [])
          .slice(0, 3)
          .map((e: { message?: string }) => e.message)
          .filter(Boolean)
          .join(' | ')
        setImportState(prev => ({
          ...prev,
          step: 'error',
          error: data.error || (detail ? t('Import failed: {reason}', { reason: detail }) : msg('Import failed')),
        }))
      }
    } catch (err: any) {
      setImportState(prev => ({
        ...prev,
        step: 'error',
        error: err.message || msg('Import failed'),
      }))
    }
  }

  const closeModal = () => {
    setShowImportModal(false)
    setImportState({ step: 'idle' })
  }

  return (
    <>
      {/* One menu instead of three look-alike grey buttons (2026-11-07):
          each item has room to say what it does, and the page header keeps
          a single line. Same menu as the Suppliers page. */}
      <ToolbarMenu
        label={exporting ? t('Exporting…') : t('Import / Export')}
        icon={exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
        groups={[{
          label: t('This rate sheet as a CSV file'),
          items: [
            {
              label: t('Export'),
              description: t('Every rate here, in the format the import reads back.'),
              icon: <Download className="w-4 h-4" />,
              onSelect: () => { if (!exporting) void handleExport('export') },
            },
            {
              label: t('Sample sheet'),
              description: t('The columns, with one filled-in example row.'),
              icon: <FileText className="w-4 h-4" />,
              onSelect: () => { if (!exporting) void handleExport('template') },
            },
            {
              label: t('Import'),
              description: t('Checks the file first and shows what it would change before saving.'),
              icon: <Upload className="w-4 h-4" />,
              onSelect: () => fileInputRef.current?.click(),
            },
          ],
        }]}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv"
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-gray-400" />
                <h3 className="text-base font-semibold text-gray-800">
                  {t('Import {what}', { what: t(config.displayName) })}
                </h3>
              </div>
              <button
                onClick={closeModal}
                className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* File info */}
              {importState.fileName && (
                <div className="text-sm text-gray-500">
                  {t('File:')} <span className="font-medium text-gray-700">{importState.fileName}</span>
                </div>
              )}

              {/* Validating */}
              {importState.step === 'validating' && (
                <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg">
                  <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
                  <span className="text-sm text-blue-700">{t('Validating CSV data...')}</span>
                </div>
              )}

              {/* Preview */}
              {importState.step === 'preview' && importState.preview && (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 bg-gray-50 rounded-lg text-center">
                      <div className="text-2xl font-bold text-gray-800">{importState.preview.totalRows}</div>
                      <div className="text-xs text-gray-500">{t('Total Rows')}</div>
                    </div>
                    <div className="p-3 bg-green-50 rounded-lg text-center">
                      <div className="text-2xl font-bold text-green-600">{importState.preview.validRows}</div>
                      <div className="text-xs text-green-600">{t('Valid')}</div>
                    </div>
                    <div className="p-3 bg-red-50 rounded-lg text-center">
                      <div className="text-2xl font-bold text-red-600">{importState.preview.invalidRows}</div>
                      <div className="text-xs text-red-600">{t('Invalid')}</div>
                    </div>
                  </div>

                  {importState.preview.errors.length > 0 && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="w-4 h-4 text-amber-600" />
                        <span className="text-sm font-medium text-amber-700">{t('Validation Warnings')}</span>
                      </div>
                      <div className="max-h-32 overflow-y-auto space-y-1">
                        {importState.preview.errors.slice(0, 10).map((err, i) => (
                          <div key={i} className="text-xs text-amber-600">
                            {t('Row {row}, {column}: {problem}', { row: err.row, column: err.column, problem: t(err.message) })}
                          </div>
                        ))}
                        {importState.preview.errors.length > 10 && (
                          <div className="text-xs text-amber-500 italic">
                            {t('...and {count} more', { count: importState.preview.errors.length - 10 })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {(importState.preview.warnings?.length ?? 0) > 0 && (
                    <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="w-4 h-4 text-amber-600" />
                        <span className="text-sm font-medium text-amber-800">{t('Check before importing')}</span>
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1">
                        {importState.preview.warnings!.map((w, i) => (
                          <div key={i} className="text-xs text-amber-700">{t(w)}</div>
                        ))}
                      </div>
                    </div>
                  )}

                  {importState.preview.validRows > 0 && (
                    <p className="text-sm text-gray-600">
                      <SentenceWith
                      text={t('Ready to import {count} valid row(s). Rows with matching service codes will be {updated}; new rows will be {inserted}.')}
                      parts={{ count: <strong>{importState.preview.validRows}</strong>, updated: <strong>{t('updated')}</strong>, inserted: <strong>{t('inserted')}</strong> }}
                    />
                    </p>
                  )}
                </>
              )}

              {/* Importing */}
              {importState.step === 'importing' && (
                <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg">
                  <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
                  <span className="text-sm text-blue-700">{t('Importing rates...')}</span>
                </div>
              )}

              {/* Done */}
              {importState.step === 'done' && importState.result && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    <span className="text-sm text-green-700">
                      {importState.result.inserted + importState.result.updated === 0
                        ? t('Nothing was changed.')
                        : importState.result.errors.length > 0 ? t('Imported, with some rows refused (below).') : t('Import completed successfully!')}
                    </span>
                  </div>
                  {importState.result.exampleRowsSkipped > 0 && (
                    <div className="text-xs text-gray-600">{t("The sample's example row was skipped.")}</div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-green-50 rounded-lg text-center">
                      <div className="text-xl font-bold text-green-600">{importState.result.inserted}</div>
                      <div className="text-xs text-green-600">{t('New Rows Inserted')}</div>
                    </div>
                    <div className="p-3 bg-blue-50 rounded-lg text-center">
                      <div className="text-xl font-bold text-blue-600">{importState.result.updated}</div>
                      <div className="text-xs text-blue-600">{t('Rows Updated')}</div>
                    </div>
                  </div>
                  {importState.result.errors.length > 0 && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <div className="text-sm font-medium text-amber-700 mb-1">{t('Some errors occurred:')}</div>
                      {importState.result.errors.slice(0, 5).map((err, i) => (
                        <div key={i} className="text-xs text-amber-600">
                          {err.operation}: {t(err.message)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Error */}
              {importState.step === 'error' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-4 bg-red-50 rounded-lg">
                    <AlertCircle className="w-5 h-5 text-red-500" />
                    <span className="text-sm text-red-700">{importState.error && t(importState.error)}</span>
                  </div>
                  {importState.preview && importState.preview.errors.length > 0 && (
                    <div className="max-h-40 overflow-y-auto space-y-1 p-3 bg-gray-50 rounded-lg">
                      {importState.preview.errors.slice(0, 20).map((err, i) => (
                        <div key={i} className="text-xs text-red-600">
                          {t('Row {row}, {column}: {problem}', { row: err.row, column: err.column, problem: t(err.message) })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
              {/* A file with any row in error is refused WHOLE by the import,
                  so the preview never offers "Import 9 Rows" for it: that
                  click imported nothing. */}
              {importState.step === 'preview' && importState.preview && importState.preview.invalidRows > 0 && (
                <>
                  <span className="mr-auto text-xs text-red-700">
                    {tn(importState.preview.invalidRows, { one: 'Nothing is imported while any row has an error — fix that row and import the file again.', other: 'Nothing is imported while any row has an error — fix those {count} rows and import the file again.' })}
                  </span>
                  <button
                    onClick={closeModal}
                    className="px-4 py-2 text-sm font-medium text-white bg-primary-500 hover:bg-primary-700 rounded-lg transition-colors"
                  >
                    {t('Close')}
                  </button>
                </>
              )}
              {importState.step === 'preview' && importState.preview && importState.preview.validRows > 0 && importState.preview.invalidRows === 0 && (
                <>
                  <button
                    onClick={closeModal}
                    className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
                  >
                    {t('Cancel')}
                  </button>
                  <button
                    onClick={handleConfirmImport}
                    className="px-4 py-2 text-sm font-medium text-white bg-primary-500 hover:bg-primary-700 rounded-lg transition-colors"
                  >
                    {tn(importState.preview.validRows, { one: 'Import {count} Row', other: 'Import {count} Rows' })}
                  </button>
                </>
              )}
              {(importState.step === 'done' || importState.step === 'error') && (
                <button
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium text-white bg-primary-500 hover:bg-primary-700 rounded-lg transition-colors"
                >
                  {t('Close')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
