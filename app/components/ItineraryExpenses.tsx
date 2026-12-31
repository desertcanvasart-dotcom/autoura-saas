'use client'

import { msg } from '@/lib/i18n/core'
import { useState, useEffect, useCallback } from 'react'
import {
  Receipt,
  ChevronDown,
  ChevronUp,
  Trash2,
  Calendar,
  ExternalLink,
  UserRound,
  Car,
  Hotel,
  Bus,
  Ticket,
  UtensilsCrossed,
  Plane,
  ConciergeBell,
  Luggage,
  Ship,
  PlaneTakeoff,
  Compass,
  Banknote,
  ClipboardList,
  Milestone,
  SquareParking,
  Fuel,
  Package,
  type LucideIcon
} from 'lucide-react'
import { useTripWords } from '@/components/itineraries/useTripWords'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import Link from 'next/link'

interface Expense {
  id: string
  expense_number: string
  itinerary_id: string | null
  supplier_id: string | null
  category: string
  description: string | null
  amount: number
  currency: string
  expense_date: string
  supplier_name: string | null
  supplier_type: string | null
  receipt_url: string | null
  receipt_filename: string | null
  status: string
  payment_method: string | null
  payment_date: string | null
  payment_reference: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

interface ItineraryExpensesProps {
  itineraryId: string
  currency: string
  onExpensesChanged?: (expenses: Expense[]) => void
  refreshTrigger?: number
}

const CATEGORY_CONFIG: Record<string, { icon: LucideIcon; label: string }> = {
  guide: { icon: UserRound, label: msg('Tour Guide') },
  driver: { icon: Car, label: msg('Driver') },
  hotel: { icon: Hotel, label: msg('Hotel/Accommodation') },
  transportation: { icon: Bus, label: msg('Transportation') },
  entrance: { icon: Ticket, label: msg('Entrance Fees') },
  meal: { icon: UtensilsCrossed, label: msg('Meals') },
  airport_staff: { icon: Plane, label: msg('Airport Staff') },
  hotel_staff: { icon: ConciergeBell, label: msg('Hotel Staff') },
  ground_handler: { icon: Luggage, label: msg('Ground Handler') },
  cruise: { icon: Ship, label: msg('Cruise') },
  flights: { icon: PlaneTakeoff, label: msg('Flights') },
  activity: { icon: Compass, label: msg('Activities & Tours') },
  tipping: { icon: Banknote, label: msg('Tipping') },
  permits: { icon: ClipboardList, label: msg('Permits/Permissions') },
  toll: { icon: Milestone, label: msg('Toll Fees') },
  parking: { icon: SquareParking, label: msg('Parking') },
  fuel: { icon: Fuel, label: msg('Fuel') },
  other: { icon: Package, label: msg('Other') }
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: msg('Pending'), color: 'text-amber-700', bg: 'bg-amber-100' },
  approved: { label: msg('Approved'), color: 'text-blue-700', bg: 'bg-blue-100' },
  paid: { label: msg('Paid'), color: 'text-green-700', bg: 'bg-green-100' },
  rejected: { label: msg('Rejected'), color: 'text-red-700', bg: 'bg-red-100' }
}

export default function ItineraryExpenses({
  itineraryId,
  currency,
  onExpensesChanged,
  refreshTrigger = 0
}: ItineraryExpensesProps) {
  const { t, tn, sum, shortDay } = useTripWords()
  const dialog = useConfirmDialog()
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(false)

  const fetchExpenses = useCallback(async () => {
    try {
      const response = await fetch(`/api/expenses?itineraryId=${itineraryId}`)
      if (response.ok) {
        const data = await response.json()
        setExpenses(data)
        onExpensesChanged?.(data)
      }
    } catch (error) {
      console.error('Error fetching itinerary expenses:', error)
    } finally {
      setLoading(false)
    }
  }, [itineraryId, onExpensesChanged])

  useEffect(() => {
    fetchExpenses()
  }, [fetchExpenses, refreshTrigger])

  const handleDelete = async (expenseId: string) => {
    const confirmed = await dialog.confirmDelete(t('expense'))
    if (!confirmed) return

    try {
      const response = await fetch(`/api/expenses/${expenseId}`, { method: 'DELETE' })
      if (response.ok) {
        fetchExpenses()
      } else {
        await dialog.alert(t('Error'), t('Failed to delete expense'), 'warning')
      }
    } catch (error) {
      console.error('Error deleting expense:', error)
      await dialog.alert(t('Error'), t('Failed to delete expense'), 'warning')
    }
  }


  const totalAmount = expenses.reduce((acc, exp) => {
    // Sum in original currencies — display purposes
    return acc + Number(exp.amount)
  }, 0)

  // Check if all expenses are same currency
  const allSameCurrency = expenses.length > 0 && expenses.every(e => e.currency === expenses[0].currency)

  if (loading) return null
  if (expenses.length === 0) return null

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full px-5 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
            <Receipt className="h-5 w-5 text-amber-600" />
          </div>
          <div className="text-left">
            <h3 className="text-sm font-semibold text-gray-900">{t('Extra Expenses')}</h3>
            <p className="text-xs text-gray-500">{t('Additional costs linked to this trip')}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-gray-500">{expenses.length} {expenses.length === 1 ? t('expense') : t('expenses')}</p>
              {allSameCurrency && (
                <p className="text-sm font-semibold text-amber-700">
                  {sum(totalAmount, expenses[0].currency)}
                </p>
              )}
            </div>
          </div>
          {expanded ? <ChevronUp className="h-5 w-5 text-gray-400" /> : <ChevronDown className="h-5 w-5 text-gray-400" />}
        </div>
      </button>

      {/* Mobile summary */}
      <div className="md:hidden px-5 pb-3">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span>{tn(expenses.length, { one: '{count} expenses', other: '{count} expenses' })}</span>
          {allSameCurrency && (
            <>
              <span className="text-gray-300">·</span>
              <span className="font-semibold text-amber-700">
                {sum(totalAmount, expenses[0].currency)}
              </span>
            </>
          )}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-gray-200">
          <div className="divide-y divide-gray-100">
            {expenses.map((expense) => {
              const cat = CATEGORY_CONFIG[expense.category] || CATEGORY_CONFIG.other
              const status = STATUS_CONFIG[expense.status] || STATUS_CONFIG.pending
              return (
                <div key={expense.id} className="px-5 py-3 flex items-center gap-4 hover:bg-gray-50">
                  {/* Category icon */}
                  <cat.icon className="w-5 h-5 text-gray-500 flex-shrink-0" />

                  {/* Main info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {expense.description || t(cat.label)}
                      </p>
                      <span className={`inline-flex px-1.5 py-0.5 rounded text-xs font-medium ${status.bg} ${status.color}`}>
                        {t(status.label)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      {expense.supplier_name && (
                        <span className="text-xs text-gray-500">{expense.supplier_name}</span>
                      )}
                      {expense.supplier_name && expense.expense_date && (
                        <span className="text-gray-300">·</span>
                      )}
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {shortDay(expense.expense_date)}
                      </span>
                      {expense.receipt_url && (
                        <>
                          <span className="text-gray-300">·</span>
                          <a
                            href={expense.receipt_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-500 hover:text-blue-700 flex items-center gap-0.5"
                          >
                            <ExternalLink className="h-3 w-3" />
                            {t('Receipt')}
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Amount */}
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold text-gray-900">
                      {sum(Number(expense.amount), expense.currency)}
                    </p>
                    {expense.currency !== currency && (
                      <p className="text-xs text-gray-400">{expense.currency}</p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <Link
                      href={`/expenses/${expense.id}`}
                      className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded transition-colors"
                      title={t('View details')}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      onClick={() => handleDelete(expense.id)}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                      title={t('Delete')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Footer with total */}
          <div className="px-5 py-3 bg-amber-50 border-t border-amber-200 flex items-center justify-between">
            <p className="text-xs font-medium text-amber-800">{t('Total Extra Expenses')}</p>
            <div className="text-right">
              {allSameCurrency ? (
                <p className="text-sm font-bold text-amber-800">
                  {sum(totalAmount, expenses[0].currency)}
                </p>
              ) : (
                <div>
                  {/* Show per-currency totals when mixed */}
                  {Object.entries(
                    expenses.reduce<Record<string, number>>((acc, exp) => {
                      acc[exp.currency] = (acc[exp.currency] || 0) + Number(exp.amount)
                      return acc
                    }, {})
                  ).map(([curr, total]) => (
                    <p key={curr} className="text-sm font-bold text-amber-800">
                      {sum(total, curr)}
                    </p>
                  ))}
                  <p className="text-xs text-amber-600 mt-0.5">{t('(converted at approximate rates)')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
