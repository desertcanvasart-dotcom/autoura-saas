'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Receipt, Plus, Upload, Loader2, X, Sparkles } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import type { CurrencyTotals } from '@/lib/currency-totals'
import { useTenant } from '@/app/contexts/TenantContext'
import { msg } from '@/lib/i18n/core'
import { useSupplierBillWords } from '../useSupplierBillWords'

const STATUS_BADGE: Record<string, string> = {
  received: 'bg-gray-100 text-gray-600', matched: 'bg-blue-100 text-blue-700',
  approved: 'bg-primary-100 text-primary-700', paid: 'bg-green-100 text-green-700',
  disputed: 'bg-red-100 text-red-700', cancelled: 'bg-gray-100 text-gray-400',
}
const MATCH_BADGE: Record<string, string> = {
  unmatched: 'bg-amber-100 text-amber-700', partial: 'bg-amber-100 text-amber-700',
  matched: 'bg-green-100 text-green-700', discrepancy: 'bg-red-100 text-red-700',
}

interface Invoice {
  id: string; internal_reference: string | null; supplier_invoice_number: string; supplier_name: string
  invoice_date: string; amount: number; currency: string; status: string; match_status: string
}
interface Summary { total: number; total_amount: CurrencyTotals; unmatched: number; approved: number; paid: number; disputed: number }

const BLANK = { supplier_invoice_number: '', supplier_name: '', invoice_date: '', due_date: '', amount: '', currency: 'EUR', tax_amount: '', description: '' }

export default function SupplierInvoicesPage() {
  const router = useRouter()
  const { t, date, money, totals, billStatus, matchName } = useSupplierBillWords()
  // Read when a load fails, so a language that arrives late does not load twice.
  const tRef = useRef(t)
  useEffect(() => { tRef.current = t }, [t])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [matchFilter, setMatchFilter] = useState('')
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ ...BLANK })
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [parseNote, setParseNote] = useState<string | null>(null)
  // The document the form was read from: attached to the new invoice on save
  // (it was thrown away, and had to be uploaded again on the detail page).
  const [parsedFile, setParsedFile] = useState<File | null>(null)
  const { tenant } = useTenant()
  const blank = () => ({ ...BLANK, currency: tenant?.default_currency || 'EUR' })

  const fetchInvoices = useCallback(async () => {
    try {
      const p = new URLSearchParams()
      if (statusFilter) p.set('status', statusFilter)
      if (matchFilter) p.set('matchStatus', matchFilter)
      if (search) p.set('supplierName', search)
      const res = await fetch(`/api/supplier-invoices?${p}`)
      const data = await res.json()
      if (data.success) { setInvoices(data.data); setSummary(data.summary) }
      else showToast('error', tRef.current(data.error || msg('Could not load supplier invoices')))
    } catch (e) { console.error(e) } finally { setLoading(false) }
  }, [statusFilter, matchFilter, search])

  useEffect(() => {
    const timer = setTimeout(fetchInvoices, search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [fetchInvoices, search])

  const onParse = async (file: File) => {
    setParsing(true); setParseNote(null)
    try {
      const fd = new FormData(); fd.append('file', file)
      const res = await fetch('/api/ai/parse-supplier-invoice', { method: 'POST', body: fd })
      const data = await res.json()
      if (data.success) {
        const d = data.data
        setForm({
          supplier_invoice_number: d.supplier_invoice_number || '', supplier_name: d.supplier_name || '',
          invoice_date: d.invoice_date || '', due_date: d.due_date || '', amount: String(d.total_amount || ''),
          currency: d.currency || form.currency, tax_amount: String(d.tax_amount || ''), description: d.description || '',
        })
        setParsedFile(file)
        setParseNote(d.notes || t('Extracted — please review the fields below.'))
      } else { setParseNote(t(data.error || 'Could not parse the document.')) }
    } catch (e: any) { setParseNote(t(e?.message || 'Parse failed')) } finally { setParsing(false) }
  }

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true)
    try {
      const res = await fetch('/api/supplier-invoices', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        // Sent as typed: the server refuses an amount that is not a number
        // above 0 (it was turned into 0 here and saved).
        body: JSON.stringify({ ...form, amount: form.amount, tax_amount: form.tax_amount || 0 }),
      })
      const data = await res.json()
      if (data.success) {
        if (parsedFile) {
          const fd = new FormData(); fd.append('file', parsedFile)
          const up = await fetch(`/api/supplier-invoices/${data.data.id}/upload`, { method: 'POST', body: fd }).catch(() => null)
          if (!up || !up.ok) showToast('error', t('Invoice created, but the document could not be attached — upload it on the invoice page'))
        }
        setShowModal(false); setForm(blank()); setParseNote(null); setParsedFile(null); router.push(`/supplier-invoices/${data.data.id}`)
      }
      else showToast('error', t(data.error || 'Failed to create'))
    } catch (e) { console.error(e) } finally { setSaving(false) }
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center"><Receipt className="h-5 w-5 text-gray-500" /></div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{t('Supplier Invoices')}</h1>
            <p className="text-sm text-gray-500">{t('Accounts payable — match, approve, and pay supplier bills')}</p>
          </div>
        </div>
        <button onClick={() => { setForm(blank()); setParseNote(null); setParsedFile(null); setShowModal(true) }}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700">
          <Plus className="h-4 w-4" /> {t('New Invoice')}
        </button>
      </div>

      {/* Summary */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <Stat label={t('Total')} value={String(summary.total)} sub={totals(summary.total_amount)} />
          <Stat label={t('Unmatched')} value={String(summary.unmatched)} accent="text-amber-600" />
          <Stat label={t('Approved', undefined, 'bills')} value={String(summary.approved)} accent="text-primary-600" />
          <Stat label={t('Paid', undefined, 'bills')} value={String(summary.paid)} accent="text-green-600" />
          <Stat label={t('Disputed')} value={String(summary.disputed)} accent="text-red-600" />
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('Search supplier...')}
            className="w-full pl-4 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
          <option value="">{t('All statuses')}</option>{['received', 'matched', 'approved', 'paid', 'disputed', 'cancelled'].map(s => <option key={s} value={s}>{billStatus(s)}</option>)}
        </select>
        <select value={matchFilter} onChange={e => setMatchFilter(e.target.value)} className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white">
          <option value="">{t('All match states')}</option>{['unmatched', 'partial', 'matched', 'discrepancy'].map(s => <option key={s} value={s}>{matchName(s)}</option>)}
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 text-primary-500 animate-spin" /></div>
      ) : invoices.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-lg p-10 text-center text-gray-500">
          <Receipt className="h-10 w-10 mx-auto mb-2 text-gray-300" /> {t('No supplier invoices yet.')}
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden divide-y divide-gray-100">
          {invoices.map(inv => (
            <button key={inv.id} onClick={() => router.push(`/supplier-invoices/${inv.id}`)}
              className="w-full text-left px-4 py-3 hover:bg-gray-50 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="basis-full sm:basis-0 sm:flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-900 truncate">{inv.supplier_name}</span>
                  <span className="text-xs text-gray-400">{inv.internal_reference || inv.supplier_invoice_number}</span>
                </div>
                <div className="text-xs text-gray-500">{inv.supplier_invoice_number} · {date(inv.invoice_date)}</div>
              </div>
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${MATCH_BADGE[inv.match_status] || ''}`}>{matchName(inv.match_status)}</span>
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_BADGE[inv.status] || ''}`}>{billStatus(inv.status)}</span>
              <span className="text-sm font-semibold text-gray-900 tabular-nums min-w-28 ml-auto sm:ml-0 text-right">{money(inv.amount, inv.currency)}</span>
            </button>
          ))}
        </div>
      )}

      {/* Create modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">{t('New Supplier Invoice')}</h2>
              <button onClick={() => setShowModal(false)} className="p-1 text-gray-400 hover:text-gray-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={onSave} className="p-4 space-y-3">
              {/* AI parse */}
              <label className="flex items-center justify-center gap-2 px-3 py-3 border-2 border-dashed border-gray-200 rounded-lg cursor-pointer hover:border-primary-500 text-sm text-gray-600">
                {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-primary-500" />}
                {parsing ? t('Reading invoice…') : t('Upload a PDF/image to auto-extract')}
                <input type="file" accept="application/pdf,image/*" className="hidden" disabled={parsing}
                  onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onParse(f) }} />
              </label>
              {parseNote && <p className="text-xs text-gray-500 bg-gray-50 rounded p-2">{parseNote}</p>}

              <Field label={t('Supplier name *')}><input required value={form.supplier_name} onChange={e => setForm({ ...form, supplier_name: e.target.value })} className={inp} /></Field>
              <Field label={t('Invoice number *')}><input required value={form.supplier_invoice_number} onChange={e => setForm({ ...form, supplier_invoice_number: e.target.value })} className={inp} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('Invoice date *')}><input required type="date" value={form.invoice_date} onChange={e => setForm({ ...form, invoice_date: e.target.value })} className={inp} /></Field>
                <Field label={t('Due date')}><input type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} className={inp} /></Field>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label={t('Amount *')}><input required type="number" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className={inp} /></Field>
                <Field label={t('Tax')}><input type="number" step="0.01" value={form.tax_amount} onChange={e => setForm({ ...form, tax_amount: e.target.value })} className={inp} /></Field>
                <Field label={t('Currency')}><select value={form.currency} onChange={e => setForm({ ...form, currency: e.target.value })} className={inp}>{SUPPORTED_CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></Field>
              </div>
              <Field label={t('Description')}><textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} className={inp} /></Field>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">{t('Cancel')}</button>
                <button type="submit" disabled={saving} className="flex-1 px-4 py-2 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-50">{saving ? t('Saving…') : t('Create')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

const inp = 'w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500'
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>{children}</div>
}
function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`text-xl font-semibold ${accent || 'text-gray-900'}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400">{sub}</p>}
    </div>
  )
}
