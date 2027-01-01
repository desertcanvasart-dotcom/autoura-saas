'use client'

import { msg } from '@/lib/i18n/core'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { useRole } from '@/hooks/useRole'
import Link from 'next/link'
import SendingDomainCard from '@/components/settings/SendingDomainCard'
import { SaveBar, useUnsavedGuard } from '@/components/settings/SettingsUI'
import UrlTabs, { type UrlTab } from '@/components/nav/UrlTabs'
import SignaturesView from './_views/SignaturesView'
import dynamic from 'next/dynamic'
import { 
  Mail, 
  Check, 
  AlertCircle, 
  Loader2,
  Unlink,
  ExternalLink,
  Plus,
  Pencil,
  Trash2,
  FileText,
  X
} from 'lucide-react'
import { createClient } from '@/app/supabase'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useI18n } from '@/components/i18n/LanguageProvider'

// The tiptap editor is only used inside the template modal, so it is fetched
// when the modal opens rather than in this page's first load.
const TemplateEditor = dynamic(
  () => import('@/components/email/RichTextEditor').then(m => m.TemplateEditor),
  { ssr: false, loading: () => <div className="min-h-[200px] rounded-lg border border-gray-200 bg-gray-50 animate-pulse" /> },
)

// What a template is for. The key is what is stored.
const CATEGORIES: Record<string, string> = {
  general: msg('General'), quote: msg('Quote'), confirmation: msg('Confirmation'), 'follow-up': msg('Follow-up'), 'thank-you': msg('Thank-you'),
}

interface EmailTemplate {
  id: string
  name: string
  subject: string
  content: string
  category: string
}

function EmailSettingsContent({ section }: { section: 'connection' | 'templates' }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const { tenant } = useTenant()
  const { isAdmin } = useRole()
  const dialog = useConfirmDialog()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [gmailConnected, setGmailConnected] = useState(false)
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string, failed?: boolean } | null>(null)

  const loadOfficeAddresses = async () => {
    try {
      const res = await fetch('/api/admin/tenant/settings')
      const data = await res.json()
      if (data.success) {
        const text = (data.settings?.office_email_addresses ?? []).join('\n')
        setSavedOfficeAddresses(text)
        setOfficeAddresses(text)
      }
    } catch {}
  }

  const saveOfficeAddresses = async () => {
    setSavingOffice(true)
    setOfficeError(null)
    try {
      const entries = officeAddresses.split('\n').map(v => v.trim()).filter(Boolean)
      const res = await fetch('/api/admin/tenant/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ office_email_addresses: entries }),
      })
      const data = await res.json()
      if (data.success) {
        setSavedOfficeAddresses(entries.join('\n'))
        setOfficeAddresses(entries.join('\n'))
      } else {
        setOfficeError(t(data.error || 'Could not save the addresses'))
      }
    } catch (e) {
      setOfficeError(e instanceof Error ? e.message : t('Could not save the addresses'))
    } finally {
      setSavingOffice(false)
    }
  }
  
  // Signatures are their own tab (_views/SignaturesView) — this component
  // used to carry a second UI over the same email_signatures table (older
  // editor, no HTML mode). One signature manager only.
  // Addresses that count as the office writing, beyond the connected mailbox
  // and its own domain. One per line, or a whole domain.
  // The draft is officeAddresses; savedOfficeAddresses is what the server
  // holds. They save with the one sticky bar.
  const [officeAddresses, setOfficeAddresses] = useState('')
  const [savedOfficeAddresses, setSavedOfficeAddresses] = useState('')
  const [savingOffice, setSavingOffice] = useState(false)
  const [officeError, setOfficeError] = useState<string | null>(null)
  const officeChanges = isAdmin && officeAddresses !== savedOfficeAddresses ? 1 : 0
  useUnsavedGuard(officeChanges > 0)
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [showTemplateModal, setShowTemplateModal] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null)
  
  const supabase = createClient()

  useEffect(() => {
    const success = searchParams.get('success')
    const error = searchParams.get('error')
    
    if (success) {
      setMessage({ type: 'success', text: msg('Gmail connected successfully!') })
    } else if (error === 'missing_scopes') {
      // Google's consent screen lets each permission be unticked; the
      // callback refuses such a connection (documents audit, round 12).
      setMessage({
        type: 'error',
        text: msg('Gmail was not connected: some permissions were left unticked on the Google consent screen. Connect again and tick every box (read, send and manage email).'),
      })
    } else if (error === 'no_company') {
      setMessage({ type: 'error', text: msg('Gmail was not connected: you are not an active member of the company you were working in. Switch to your company and connect again.') })
    } else if (error === 'session_mismatch') {
      setMessage({ type: 'error', text: msg('Gmail was not connected: the Google sign-in was finished by a different account than the one that started it. Sign in to Autoura as yourself and click Connect again — never use a Connect link someone else sent you.') })
    } else if (error === 'encryption_not_configured') {
      setMessage({ type: 'error', text: msg('Gmail was not connected: this server cannot store the connection safely yet (its encryption key is not set). Nothing was saved. Please contact support.') })
    } else if (error) {
      setMessage({ type: 'error', text: error, failed: true })
    }
  }, [searchParams])

  useEffect(() => {
    if (user) {
      checkGmailConnection()
      fetchTemplates()
      loadOfficeAddresses()
    }
  }, [user, tenant?.id])

  const checkGmailConnection = async () => {
    if (!user) return
    try {
      // This person's mailbox in the company being worked in (migration 415).
      if (!tenant?.id) return
      const { data, error } = await supabase
        .from('gmail_tokens')
        .select('email')
        .eq('user_id', user.id)
        .eq('tenant_id', tenant.id)
        .maybeSingle()

      if (data && !error) {
        setGmailConnected(true)
        setConnectedEmail(data.email)
      }
    } catch (err) {
      // Not connected
    } finally {
      setLoading(false)
    }
  }

  const fetchTemplates = async () => {
    if (!user) return
    try {
      const response = await fetch(`/api/email/templates?userId=${user.id}`)
      const data = await response.json()
      if (data.templates) {
        setTemplates(data.templates)
      }
    } catch (err) {
      console.error('Error fetching templates:', err)
    }
  }

  const handleConnectGmail = async () => {
    if (!user) return
    
    setConnecting(true)
    try {
      const response = await fetch('/api/gmail/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      })

      const data = await response.json()
      
      if (data.authUrl) {
        window.location.href = data.authUrl
      } else {
        throw new Error(t(data.error || 'Failed to get auth URL'))
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message })
      setConnecting(false)
    }
  }

  const handleDisconnectGmail = async () => {
    if (!user) return
    if (!(await dialog.confirm({ message: t('Are you sure you want to disconnect Gmail?'), variant: 'danger', confirmText: t('Delete') }))) return

    try {
      // Only this company's mailbox: the same person's mailbox in another
      // company stays connected.
      if (!tenant?.id) return
      // Server-side, so the access is also revoked at Google (not just
      // forgotten here).
      const res = await fetch('/api/gmail/connect', { method: 'DELETE' })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(t(body.error || 'Could not disconnect Gmail'))
      }

      setGmailConnected(false)
      setConnectedEmail(null)
      setMessage({ type: 'success', text: t('Gmail disconnected successfully') })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message })
    }
  }

  const handleDeleteTemplate = async (id: string) => {
    if (!user) return
    if (!(await dialog.confirm({ message: t('Delete this template?'), variant: 'danger', confirmText: t('Delete') }))) return
    
    try {
      const res = await fetch('/api/email/templates', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) setMessage({ type: 'error', text: t(data.error || 'Could not delete the template') })
      fetchTemplates()
    } catch (err) {
      console.error('Error deleting template:', err)
      setMessage({ type: 'error', text: t('Could not delete the template') })
    }
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      <div className="pt-2">
        <div className="max-w-3xl space-y-4">
          
          {/* Message */}
          {message && (
            <div className={`flex items-center gap-2 p-3 rounded-lg border ${
              message.type === 'success' 
                ? 'bg-green-50 border-green-200 text-green-700' 
                : 'bg-red-50 border-red-200 text-red-700'
            }`}>
              {message.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span className="text-sm">{message.failed ? t('Connection failed: {reason}', { reason: message.text }) : t(message.text)}</span>
              <button onClick={() => setMessage(null)} className="ml-auto">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Connection Tab */}
          {section === 'connection' && (
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none">
                    <path d="M22 6C22 4.9 21.1 4 20 4H4C2.9 4 2 4.9 2 6V18C2 19.1 2.9 20 4 20H20C21.1 20 22 19.1 22 18V6ZM20 6L12 11L4 6H20ZM20 18H4V8L12 13L20 8V18Z" fill="#EA4335"/>
                  </svg>
                </div>
                
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-gray-900">{t('Gmail')}</h3>
                  <p className="text-xs text-gray-500 mt-0.5 mb-3">
                    {t('Connect your Gmail account to read and send emails directly from Autoura')}
                  </p>

                  {loading ? (
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t('Checking connection...')}
                    </div>
                  ) : gmailConnected ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-lg">
                        <Check className="w-4 h-4 text-green-600" />
                        <span className="text-sm text-green-700">
                          {t('Connected as')} <strong>{connectedEmail}</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href="/inbox"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          {t('Open Inbox')}
                        </Link>
                        <button
                          onClick={handleDisconnectGmail}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50 transition-colors"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                          {t('Disconnect')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={handleConnectGmail}
                      disabled={connecting}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#EA4335] rounded-lg hover:bg-[#d33426] transition-colors disabled:opacity-50"
                    >
                      {connecting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {t('Connecting...')}
                        </>
                      ) : (
                        <>
                          <ExternalLink className="w-4 h-4" />
                          {t('Connect Gmail')}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* The office's other addresses (migration 367) */}
              {/* Company-wide, so admins only (the API is too); everyone connects their own Gmail above. */}
              {isAdmin && (
              <div className="bg-white rounded-lg border border-gray-200 p-4 mt-4">
                <h3 className="text-sm font-semibold text-gray-900">{t('Our other email addresses')}</h3>
                <p className="text-xs text-gray-500 mt-1">
                  {t('Replies sent from the connected mailbox, or from any address on its domain, are already recognised as ours. Add anything else your office answers from — a colleague’s address on another domain, or a partner office. One per line; a whole domain works too.')}
                </p>
                <textarea
                  value={officeAddresses}
                  onChange={(e) => setOfficeAddresses(e.target.value)}
                  rows={4}
                  placeholder={'hello@another-domain.com\npartner-office.com'}
                  className="mt-2 w-full text-sm border border-gray-300 rounded-lg px-3 py-2 font-mono"
                />
                <p className="mt-2 text-xs text-gray-500">
                  {t('Used to tell our reply from a customer’s message.')}
                </p>
              </div>
              )}
            </div>
          )}

          {/* Templates Tab */}
          {section === 'templates' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">{t('Email Templates')}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">{t('Create reusable email templates')}</p>
                </div>
                <button
                  onClick={() => { setEditingTemplate(null); setShowTemplateModal(true); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t('New Template')}
                </button>
              </div>

              {templates.length === 0 ? (
                <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
                  <FileText className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm text-gray-600">{t('No templates yet')}</p>
                  <p className="text-xs text-gray-400 mt-1">{t('Create templates for quotes, confirmations, and more')}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {templates.map((template) => (
                    <div key={template.id} className="bg-white rounded-lg border border-gray-200 p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <span className="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded font-medium uppercase">
                            {t(CATEGORIES[template.category] ?? template.category)}
                          </span>
                          <h4 className="text-sm font-medium text-gray-900 mt-1">{template.name}</h4>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => { setEditingTemplate(template); setShowTemplateModal(true); }}
                            className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5 text-gray-500" />
                          </button>
                          <button
                            onClick={() => handleDeleteTemplate(template.id)}
                            className="p-1.5 hover:bg-red-50 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-500" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-gray-600 truncate">{t('Subject: {subject}', { subject: template.subject })}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'connection' && <SendingDomainCard canManage={isAdmin} />}

          {/* The office addresses above save with the one sticky bar (admins only, like the card). */}
          {section === 'connection' && isAdmin && (
            <SaveBar
              changes={officeChanges}
              saving={savingOffice}
              error={officeError}
              onDiscard={() => { setOfficeAddresses(savedOfficeAddresses); setOfficeError(null) }}
              onSave={saveOfficeAddresses}
            />
          )}
        </div>
      </div>


      {/* Template Modal */}
      {showTemplateModal && (
        <TemplateModal
          template={editingTemplate}
          userId={user?.id || ''}
          onClose={() => setShowTemplateModal(false)}
          onSaved={() => {
            setShowTemplateModal(false)
            fetchTemplates()
          }}
        />
      )}
    </div>
  )
}

// Template Modal - Now using RichTextEditor
function TemplateModal({
  template,
  userId,
  onClose,
  onSaved,
}: {
  template: EmailTemplate | null
  userId: string
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useI18n()
  const [name, setName] = useState(template?.name || '')
  const [subject, setSubject] = useState(template?.subject || '')
  const [content, setContent] = useState(template?.content || '')
  const [category, setCategory] = useState(template?.category || 'general')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const handleSave = async () => {
    if (!name || !subject || !content) return
    setSaveError(null)
    
    setSaving(true)
    try {
      const method = template ? 'PUT' : 'POST'
      const body = template
        ? { id: template.id, userId, name, subject, content, category }
        : { userId, name, subject, content, category }

      const res = await fetch('/api/email/templates', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        setSaveError(t(data.error || 'Could not save the template'))
        return
      }
      onSaved()
    } catch (err) {
      console.error('Error saving template:', err)
      setSaveError(t('Could not save the template'))
    } finally {
      setSaving(false)
    }
  }


  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">
            {template ? t('Edit Template') : t('New Template')}
          </h3>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('Name')}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md focus:ring-1 focus:ring-primary-500 outline-none"
                placeholder={t('e.g., Quote Template')}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('Category')}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-3 py-0 text-sm border border-gray-200 rounded-md focus:ring-1 focus:ring-primary-500 outline-none bg-white"
              >
                {Object.entries(CATEGORIES).map(([value, label]) => (
                  <option key={value} value={value}>{t(label)}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">{t('Subject Line')}</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md focus:ring-1 focus:ring-primary-500 outline-none"
              placeholder={t('e.g., Your Custom Egypt Itinerary')}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">{t('Content')}</label>
            <TemplateEditor
              content={content}
              onChange={setContent}
              placeholder={t('Write your template content...')}
            />
            <p className="text-xs text-gray-400 mt-1">
              {t('Tip: Use placeholders like {examples} for dynamic content', { examples: '{{client_name}}, {{dates}}, {{total}}' })}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-200 bg-gray-50">
          {saveError && <p className="mr-auto text-sm text-red-600">{saveError}</p>}
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200 rounded-lg"
          >
            {t('Cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !name || !subject || !content}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
          >
            {saving ? t('Saving...') : t('Save')}
          </button>
        </div>
      </div>
    </div>
  )
}

// Email & signature: the Gmail connection, signatures and templates, each a
// tab held in ?tab= (the old /settings/email-signatures redirects here).
const TABS: UrlTab[] = [
  { key: 'connection', label: msg('Connection'), roles: ['admin', 'manager', 'member'], render: () => <EmailSettingsContent section="connection" /> },
  { key: 'signatures', label: msg('Signatures'), roles: ['admin', 'manager', 'member'], render: () => <SignaturesView /> },
  { key: 'templates', label: msg('Templates'), context: 'email', roles: ['admin', 'manager', 'member'], render: () => <EmailSettingsContent section="templates" /> },
]

export default function EmailSettingsPage() {
  const { t } = useI18n()
  return (
    <Suspense fallback={
      <div className="px-4 sm:px-6 lg:px-8 py-12 max-w-5xl flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    }>
      <UrlTabs tabs={TABS} label={t('Email & signature')} />
    </Suspense>
  )
}
