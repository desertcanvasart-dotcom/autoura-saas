'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/app/supabase'
import { useTenant } from '@/app/contexts/TenantContext'
import { useAuth } from '@/app/contexts/AuthContext'
import { useRole } from '@/hooks/useRole'
import { X, Clock, AlertCircle, Trash2 } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { FOLLOWUP_TYPES } from '@/components/clients/useActivityWords'

const supabase = createClient()

interface AddFollowupModalProps {
  isOpen: boolean
  onClose: () => void
  clientId: string
  clientName: string
  onSuccess: () => void
  editFollowup?: any // Pass existing followup to edit
}

export default function AddFollowupModal({ 
  isOpen, 
  onClose, 
  clientId, 
  clientName,
  onSuccess,
  editFollowup 
}: AddFollowupModalProps) {
  const { tenant } = useTenant()
  const { t } = useI18n()
  const { user } = useAuth()
  const { role } = useRole()
  const isEditMode = !!editFollowup

  // Who a follow-up is for: a login (client_followups.assigned_to). Staff see
  // only follow-ups that are theirs or no one's (migration 457), so they may
  // keep one for themselves or leave it to anyone, not hand it to a colleague.
  const [people, setPeople] = useState<{ user_id: string; name: string }[]>([])
  useEffect(() => {
    if (!isOpen) return
    fetch('/api/team-members?active=true')
      .then(r => (r.ok ? r.json() : null))
      .then(j => setPeople(((j?.data ?? []) as { user_id: string | null; name: string }[])
        .filter((m): m is { user_id: string; name: string } => !!m.user_id)))
      .catch(() => setPeople([]))
  }, [isOpen])
  const assignable = role === 'member' ? people.filter(p => p.user_id === user?.id) : people

  const [formData, setFormData] = useState({
    followup_type: 'call',
    due_date: '',
    priority: 'medium',
    notes: '',
    assigned_to: ''
  })
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Populate form when editing
  useEffect(() => {
    if (editFollowup) {
      setFormData({
        followup_type: editFollowup.followup_type || 'call',
        due_date: editFollowup.due_date || '',
        priority: editFollowup.priority || 'medium',
        notes: editFollowup.notes || '',
        assigned_to: editFollowup.assigned_to || ''
      })
    } else {
      // Reset form for adding new
      setFormData({
        followup_type: 'call',
        due_date: '',
        priority: 'medium',
        notes: '',
        assigned_to: user?.id ?? ''
      })
    }
  }, [editFollowup, isOpen, user?.id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setError(null)

    try {
      // Validate due date
      if (!formData.due_date) {
        throw new Error(t('Please select a due date'))
      }

      // Named after its type, in English: every colleague reads it in their own language.
      const title = `${FOLLOWUP_TYPES[formData.followup_type] || FOLLOWUP_TYPES.other} - ${clientName}`

      if (isEditMode) {
        // Update existing followup
        const { error: updateError } = await supabase
          .from('client_followups')
          .update({
            description: title,
            due_date: formData.due_date,
            priority: formData.priority,
            notes: formData.notes || null,
            assigned_to: formData.assigned_to || null
          })
          .eq('id', editFollowup.id)

        if (updateError) throw updateError
      } else {
        if (!tenant) {
          throw new Error(t('No active tenant found'))
        }

        // Create new followup
        const { error: insertError } = await supabase
          .from('client_followups')
          .insert({
            tenant_id: tenant.id,
            client_id: clientId,
            description: title,
            due_date: formData.due_date,
            priority: formData.priority,
            status: 'pending',
            notes: formData.notes || null,
            assigned_to: formData.assigned_to || null
          })

        if (insertError) throw insertError
      }

      // Reset form
      setFormData({
        followup_type: 'call',
        due_date: '',
        priority: 'medium',
        notes: '',
        assigned_to: user?.id ?? ''
      })

      // Success
      onSuccess()
      onClose()
      
    } catch (err: any) {
      console.error('Error saving follow-up:', err)
      setError(t(err.message || 'Failed to save follow-up'))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    setIsDeleting(true)
    setError(null)

    try {
      const { error: deleteError } = await supabase
        .from('client_followups')
        .delete()
        .eq('id', editFollowup.id)

      if (deleteError) throw deleteError

      // Success
      onSuccess()
      onClose()
      
    } catch (err: any) {
      console.error('Error deleting follow-up:', err)
      setError(t(err.message || 'Failed to delete follow-up'))
    } finally {
      setIsDeleting(false)
      setShowDeleteConfirm(false)
    }
  }

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {isEditMode ? t('Edit Follow-up') : t('Add Follow-up')}
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              {isEditMode ? t('Update follow-up details') : t('Schedule a follow-up with {name}', { name: clientName })}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-800">{t('Error')}</p>
                <p className="text-sm text-red-600">{error}</p>
              </div>
            </div>
          )}

          {/* Follow-up Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('Follow-up Type *')}
            </label>
            <select
              value={formData.followup_type}
              onChange={(e) => handleChange('followup_type', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            >
              <option value="call">{t('Phone Call')}</option>
              <option value="email">{t('Email')}</option>
              <option value="whatsapp">{t('WhatsApp Message')}</option>
              <option value="meeting">{t('Meeting')}</option>
              <option value="quote">{t('Send Quote')}</option>
              <option value="booking_confirmation">{t('Booking Confirmation')}</option>
              <option value="payment_reminder">{t('Payment Reminder')}</option>
              <option value="feedback">{t('Request Feedback')}</option>
              <option value="other">{t('Other')}</option>
            </select>
          </div>

          {/* Due Date & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('Due Date *')}
              </label>
              <input
                type="date"
                value={formData.due_date}
                onChange={(e) => handleChange('due_date', e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('Priority *')}
              </label>
              <select
                value={formData.priority}
                onChange={(e) => handleChange('priority', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              >
                <option value="low">{t('Low', undefined, 'priority')}</option>
                <option value="medium">{t('Medium', undefined, 'priority')}</option>
                <option value="high">{t('High', undefined, 'priority')}</option>
                {/* No "Urgent": client_followups allows low / medium / high
                    only (migration 035), so it failed to save. */}
              </select>
            </div>
          </div>

          {/* Assigned to */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('Assigned to')}
            </label>
            <select
              value={formData.assigned_to}
              onChange={(e) => handleChange('assigned_to', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="">{t('Anyone on the team')}</option>
              {assignable.map(p => (
                <option key={p.user_id} value={p.user_id}>{p.user_id === user?.id ? t('{name} (me)', { name: p.name }) : p.name}</option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('Notes (Optional)')}
            </label>
            <textarea
              value={formData.notes}
              onChange={(e) => handleChange('notes', e.target.value)}
              rows={4}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              placeholder={t('Add any additional details or context...')}
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-4 border-t border-gray-200">
            {isEditMode && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-3 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 font-medium transition-colors flex items-center gap-2"
                disabled={isSaving || isDeleting}
              >
                <Trash2 className="w-4 h-4" />
                {t('Delete')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors"
              disabled={isSaving || isDeleting}
            >
              {t('Cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving || isDeleting}
              className="flex-1 px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium transition-colors disabled:bg-primary-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSaving ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  {t('Saving...')}
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4" />
                  {isEditMode ? t('Update Follow-up') : t('Schedule Follow-up')}
                </>
              )}
            </button>
          </div>
        </form>

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center rounded-xl">
            <div className="bg-white rounded-lg shadow-xl p-6 max-w-md mx-4">
              <h3 className="text-lg font-bold text-gray-900 mb-2">{t('Delete Follow-up?')}</h3>
              <p className="text-gray-600 mb-6">
                {t('Are you sure you want to delete this follow-up? This action cannot be undone.')}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                  disabled={isDeleting}
                >
                  {t('Cancel')}
                </button>
                <button
                  onClick={handleDelete}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-red-300"
                  disabled={isDeleting}
                >
                  {isDeleting ? t('Deleting...') : t('Delete')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}