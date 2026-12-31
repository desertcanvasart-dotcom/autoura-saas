'use client'

import { msg } from '@/lib/i18n/core'
import { useState, useEffect } from 'react'
import { Plus, X, Receipt } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { showToast } from '@/app/contexts/ToastContext'
import ExpenseSupplierPicker from '@/components/expenses/ExpenseSupplierPicker'
import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import { useTenant } from '@/app/contexts/TenantContext'
import { todayLocal } from '@/lib/today'
import { TRIP_EXPENSE_CATEGORIES } from '@/lib/expense-categories'

interface AddExpenseFromItineraryProps {
  itineraryId: string
  itineraryCode: string
  clientName: string
  onExpenseAdded?: () => void
  /** Bump to open the form from elsewhere (the itinerary page's ⋯ menu). */
  openSignal?: number
  /** No button of its own: opened only by openSignal. */
  hideTrigger?: boolean
}

interface FormData {
  category: string
  description: string
  amount: number
  currency: string
  expense_date: string
  supplier_id: string | null
  supplier_name: string
  supplier_type: string
  receipt_url: string
  status: string
  payment_method: string
  notes: string
}

const PAYMENT_METHODS = [
  { value: 'cash', label: msg('Cash') },
  { value: 'bank_transfer', label: msg('Bank Transfer') },
  { value: 'credit_card', label: msg('Credit Card') },
  { value: 'company_card', label: msg('Company Card') }
]

export default function AddExpenseFromItinerary({ 
  itineraryId, 
  itineraryCode, 
  clientName,
  onExpenseAdded,
  openSignal = 0,
  hideTrigger = false,
}: AddExpenseFromItineraryProps) {
  const { t } = useI18n()
  const [isOpen, setIsOpen] = useState(false)
  useEffect(() => {
    if (openSignal > 0) setIsOpen(true)
  }, [openSignal])
  const [saving, setSaving] = useState(false)
  const [city, setCity] = useState('')
  // The agency's currency and today's local date (it was EUR, and the UTC day).
  const { tenant } = useTenant()
  const agencyCurrency = tenant?.default_currency || 'EUR'
  const [formData, setFormData] = useState<FormData>({
    category: '',
    description: '',
    amount: 0,
    currency: agencyCurrency,
    expense_date: todayLocal(),
    supplier_id: null,
    supplier_name: '',
    supplier_type: '',
    receipt_url: '',
    status: 'pending',
    payment_method: '',
    notes: ''
  })

  const resetForm = () => {
    setFormData({
      category: '',
      description: '',
      amount: 0,
      currency: agencyCurrency,
      expense_date: todayLocal(),
      supplier_id: null,
      supplier_name: '',
      supplier_type: '',
      receipt_url: '',
      status: 'pending',
      payment_method: '',
      notes: ''
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          itinerary_id: itineraryId
        })
      })

      if (response.ok) {
        setIsOpen(false)
        resetForm()
        onExpenseAdded?.()
      } else {
        const error = await response.json()
        showToast('error', t(error.error || 'Failed to save expense'))
      }
    } catch (error) {
      console.error('Error saving expense:', error)
      showToast('error', t('Failed to save expense'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {/* Trigger Button */}
      {!hideTrigger && (
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-primary-500 hover:text-primary-500 transition-colors"
        >
          <Receipt className="h-4 w-4" />
          {t('Add Expense')}
        </button>
      )}

      {/* Modal */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50 rounded-t-xl">
              <div>
                <h2 className="text-base font-semibold text-gray-900">{t('Add Expense')}</h2>
                <p className="text-xs text-gray-500">{itineraryCode} • {clientName}</p>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* Category & Amount */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    {t('Category')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.category}
                    // A new category lists other suppliers: the one picked for the old one goes.
                    onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value, supplier_id: null, supplier_name: '', supplier_type: '' }))}
                    required
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-white"
                  >
                    <option value="">{t('Select Category')}</option>
                    {TRIP_EXPENSE_CATEGORIES.map(cat => (
                      <option key={cat.value} value={cat.value}>{t(cat.label)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    {t('Amount')} <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={formData.currency}
                      onChange={(e) => setFormData(prev => ({ ...prev, currency: e.target.value }))}
                      className="w-20 px-2 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                    >
                      {SUPPORTED_CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input
                      type="number"
                      value={formData.amount}
                      onChange={(e) => setFormData(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                      step="0.01"
                      min="0"
                      required
                      className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Description')}</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={t('e.g., Guide fee for Pyramids tour')}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              {/* Date */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  {t('Expense Date')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={formData.expense_date}
                  onChange={(e) => setFormData(prev => ({ ...prev, expense_date: e.target.value }))}
                  required
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              {/* Supplier: location, then one of the agency's suppliers for this category */}
              <ExpenseSupplierPicker
                category={formData.category}
                city={city}
                onCityChange={setCity}
                value={{ supplier_id: formData.supplier_id, supplier_name: formData.supplier_name, supplier_type: formData.supplier_type }}
                onChange={v => setFormData(prev => ({ ...prev, ...v }))}
              />

              {/* Payment Method */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Payment Method')}</label>
                <select
                  value={formData.payment_method}
                  onChange={(e) => setFormData(prev => ({ ...prev, payment_method: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                >
                  <option value="">{t('Select Method')}</option>
                  {PAYMENT_METHODS.map(method => (
                    <option key={method.value} value={method.value}>{t(method.label)}</option>
                  ))}
                </select>
              </div>

              {/* Receipt URL */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Receipt URL')}</label>
                <input
                  type="url"
                  value={formData.receipt_url}
                  onChange={(e) => setFormData(prev => ({ ...prev, receipt_url: e.target.value }))}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Notes')}</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  placeholder={t('Additional notes...')}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
                >
                  {saving ? t('Saving...') : t('Add Expense')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}