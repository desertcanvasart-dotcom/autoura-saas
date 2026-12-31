'use client'

import { useState, useRef } from 'react'
import { useDismissOnOutside } from '@/lib/use-dismiss-on-outside'
import { Clock, Eye, Send, CheckCircle, XCircle, AlertCircle, Loader2 } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { useConfirmDialog } from '@/components/ConfirmDialog'

interface StatusManagerProps {
  quoteId: string
  quoteType: 'b2c' | 'b2b'
  currentStatus: string
  onStatusChange: () => void
}

const STATUS_CONFIG: Record<string, {
  label: string
  color: string
  bg: string
  border: string
  icon: any
  description: string
}> = {
  draft: {
    label: msg('Draft'),
    color: 'text-gray-700',
    bg: 'bg-gray-100',
    border: 'border-gray-300',
    icon: Clock,
    description: msg('Quote is being prepared')
  },
  sent: {
    label: msg('Sent'),
    color: 'text-blue-700',
    bg: 'bg-blue-100',
    border: 'border-blue-300',
    icon: Send,
    description: msg('Quote has been sent to client/partner')
  },
  viewed: {
    label: msg('Viewed'),
    color: 'text-primary-700',
    bg: 'bg-primary-100',
    border: 'border-primary-300',
    icon: Eye,
    description: msg('Client/partner has viewed the quote (B2C only)')
  },
  accepted: {
    label: msg('Accepted'),
    color: 'text-green-700',
    bg: 'bg-green-100',
    border: 'border-green-300',
    icon: CheckCircle,
    description: msg('Quote accepted - ready to proceed')
  },
  rejected: {
    label: msg('Rejected'),
    color: 'text-red-700',
    bg: 'bg-red-100',
    border: 'border-red-300',
    icon: XCircle,
    description: msg('Quote was declined')
  },
  expired: {
    label: msg('Expired'),
    color: 'text-amber-700',
    bg: 'bg-amber-100',
    border: 'border-amber-300',
    icon: AlertCircle,
    description: msg('Quote validity period has passed')
  }
}

// B2C has all statuses, B2B excludes 'viewed'
const B2C_STATUSES = ['draft', 'sent', 'viewed', 'accepted', 'rejected', 'expired']
const B2B_STATUSES = ['draft', 'sent', 'accepted', 'rejected', 'expired']

export default function StatusManager({
  quoteId,
  quoteType,
  currentStatus,
  onStatusChange
}: StatusManagerProps) {
  const dialog = useConfirmDialog()
  const { t } = useI18n()
  const [isChanging, setIsChanging] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  // No backdrop: the old fixed-inset-0 layer closed the popover by EATING
  // the click — the first press on a button elsewhere did nothing but close
  // it. See lib/use-dismiss-on-outside.ts (ported from travel-ops-pro, AUT-W02).
  useDismissOnOutside(showDropdown, dropdownRef, () => setShowDropdown(false))
  const [error, setError] = useState<string | null>(null)

  const availableStatuses = quoteType === 'b2c' ? B2C_STATUSES : B2B_STATUSES
  const config = STATUS_CONFIG[currentStatus] || STATUS_CONFIG.draft
  const Icon = config.icon

  const handleStatusChange = async (newStatus: string) => {
    if (newStatus === currentStatus) {
      setShowDropdown(false)
      return
    }

    // Confirmation for critical status changes
    const criticalStatuses = ['accepted', 'rejected', 'expired']
    if (criticalStatuses.includes(newStatus)) {
      const status = t(STATUS_CONFIG[newStatus].label)
      const confirmed = await dialog.confirm({
        message: t('Mark this quote as “{status}”?', { status }),
      })
      if (!confirmed) {
        setShowDropdown(false)
        return
      }
    }

    try {
      setIsChanging(true)
      setError(null)
      setShowDropdown(false)

      const response = await fetch(`/api/quotes/${quoteType}/${quoteId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: newStatus,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(t(data.error || 'Failed to update status'))
      }

      // Notify parent component to refresh
      onStatusChange()

    } catch (err: any) {
      setError(err.message)
      setTimeout(() => setError(null), 5000)
    } finally {
      setIsChanging(false)
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Current Status Badge */}
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        disabled={isChanging}
        className={`
          flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm
          ${config.bg} ${config.color} ${config.border} border-2
          hover:opacity-80 transition-opacity
          disabled:opacity-50 disabled:cursor-not-allowed
        `}
      >
        {isChanging ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Icon className="w-4 h-4" />
        )}
        <span>{t(config.label)}</span>
        <svg
          className={`w-4 h-4 transition-transform ${showDropdown ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {showDropdown && (
        <>

          {/* Dropdown */}
          <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-20 overflow-hidden">
            <div className="p-2">
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide px-2 py-1 mb-1">
                {t('Change Status')}
              </div>
              {availableStatuses.map((status) => {
                const statusConfig = STATUS_CONFIG[status]
                const StatusIcon = statusConfig.icon
                const isCurrent = status === currentStatus

                return (
                  <button
                    key={status}
                    onClick={() => handleStatusChange(status)}
                    disabled={isCurrent}
                    className={`
                      w-full flex items-start gap-3 px-3 py-2 rounded-lg text-left
                      transition-colors
                      ${isCurrent
                        ? 'bg-gray-50 cursor-default'
                        : 'hover:bg-gray-50 cursor-pointer'
                      }
                      disabled:opacity-50
                    `}
                  >
                    <div className={`mt-0.5 ${statusConfig.color}`}>
                      <StatusIcon className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">
                          {t(statusConfig.label)}
                        </span>
                        {isCurrent && (
                          <span className="text-xs text-gray-500">{t('(Current)')}</span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {t(statusConfig.description)}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}

      {/* Error Message */}
      {error && (
        <div className="absolute top-full right-0 mt-2 w-64 bg-red-50 border border-red-200 rounded-lg p-3 z-20">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-medium text-red-800">{t('Failed to update status')}</p>
              <p className="text-xs text-red-600 mt-1">{error}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
