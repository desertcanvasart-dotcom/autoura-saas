'use client'

// Super-admin: WhatsApp messages to the shared number that no single company
// could be named for (migration 549, lib/whatsapp-shared-routing). A phone
// that two companies have written to, or that nobody knows, is not guessed:
// its message waits here until someone gives it to a company. Backed by
// /api/super-admin/whatsapp-held (GET) and …/[id]/assign (POST).

import { chatPhoneText } from '@/lib/whatsapp-phone'
import { useEffect, useState, useCallback } from 'react'
import { Inbox, Check } from 'lucide-react'

interface HeldMessage {
  id: string
  from_number: string
  sender_name: string | null
  message_body: string | null
  media_type: string | null
  media_filename: string | null
  reason: 'no_company' | 'several_companies'
  candidate_tenant_ids: string[]
  received_at: string
  assigned_tenant_id: string | null
  assigned_by_email: string | null
  assigned_at: string | null
}

interface TenantOption {
  id: string
  company_name: string | null
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

export default function HeldWhatsAppPage() {
  const [messages, setMessages] = useState<HeldMessage[]>([])
  const [tenants, setTenants] = useState<TenantOption[]>([])
  const [waiting, setWaiting] = useState(0)
  const [showAssigned, setShowAssigned] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [choice, setChoice] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/super-admin/whatsapp-held${showAssigned ? '?show=assigned' : ''}`)
      const data = await res.json()
      if (!data.success) throw new Error(data.error || 'Could not load the held messages')
      setMessages(data.messages)
      setTenants(data.tenants)
      setWaiting(data.waiting)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [showAssigned])

  useEffect(() => { load() }, [load])

  const nameOf = (id: string | null) => tenants.find(t => t.id === id)?.company_name || 'Unnamed company'

  const assign = async (message: HeldMessage) => {
    const tenantId = choice[message.id]
    if (!tenantId) return
    if (!window.confirm(`Give this message to ${nameOf(tenantId)}? Their team will see it in their WhatsApp inbox. This cannot be undone here.`)) return
    setSaving(message.id)
    setError(null)
    try {
      const res = await fetch(`/api/super-admin/whatsapp-held/${message.id}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenant_id: tenantId }),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error || 'Could not assign the message')
      await load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(null)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-white flex items-center gap-2">
          <Inbox className="w-5 h-5" />
          Held WhatsApp messages
          {waiting > 0 && <span className="text-xs bg-amber-600 text-white rounded-full px-2 py-0.5">{waiting} waiting</span>}
        </h1>
        <p className="text-sm text-gray-400 mt-1 max-w-3xl">
          Messages sent to the shared WhatsApp number when the sender could not be matched to exactly one company.
          They are in no company&apos;s inbox until you assign them. A company with its own number never has messages here.
        </p>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 bg-red-900/40 border border-red-800 rounded-lg text-sm text-red-300">{error}</div>
      )}

      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={() => setShowAssigned(false)}
          className={`px-3 py-1.5 rounded-lg text-sm ${!showAssigned ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}
        >
          Waiting
        </button>
        <button
          onClick={() => setShowAssigned(true)}
          className={`px-3 py-1.5 rounded-lg text-sm ${showAssigned ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}
        >
          Assigned
        </button>
      </div>

      <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
          </div>
        ) : messages.length === 0 ? (
          <p className="px-5 py-10 text-sm text-gray-400 text-center">
            {showAssigned ? 'No message has been assigned yet.' : 'No message is waiting.'}
          </p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">Received</th>
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">From</th>
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">Message</th>
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">Why held</th>
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">{showAssigned ? 'Assigned' : 'Assign to'}</th>
              </tr>
            </thead>
            <tbody>
              {messages.map(m => (
                <tr key={m.id} className="border-b border-gray-700/50 align-top">
                  <td className="px-5 py-3 text-sm text-gray-300 whitespace-nowrap">{when(m.received_at)}</td>
                  <td className="px-5 py-3 text-sm text-gray-200">
                    <div className="font-mono text-xs">{chatPhoneText(m.from_number)}</div>
                    {m.sender_name && <div className="text-gray-400 text-xs">{m.sender_name}</div>}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-200 max-w-md">
                    {m.message_body && <div className="whitespace-pre-wrap break-words">{m.message_body}</div>}
                    {m.media_type && <div className="text-gray-400 text-xs mt-1">Attachment: {m.media_filename || m.media_type}</div>}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-300">
                    {m.reason === 'no_company' ? (
                      'No company has spoken to this number'
                    ) : (
                      <>
                        Several companies have:
                        <ul className="text-xs text-gray-400 mt-1">
                          {m.candidate_tenant_ids.map(id => <li key={id}>{nameOf(id)}</li>)}
                        </ul>
                      </>
                    )}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-200">
                    {showAssigned ? (
                      <>
                        <div>{nameOf(m.assigned_tenant_id)}</div>
                        <div className="text-xs text-gray-400">by {m.assigned_by_email || 'unknown'}, {when(m.assigned_at)}</div>
                      </>
                    ) : (
                      <div className="flex items-center gap-2">
                        <select
                          value={choice[m.id] ?? ''}
                          onChange={e => setChoice(c => ({ ...c, [m.id]: e.target.value }))}
                          className="bg-gray-900 border border-gray-700 rounded-lg px-2 py-1.5 text-sm text-white outline-none cursor-pointer max-w-[14rem]"
                        >
                          <option value="">Choose a company…</option>
                          {m.candidate_tenant_ids.length > 0 && (
                            <optgroup label="Have spoken to this number">
                              {m.candidate_tenant_ids.map(id => <option key={id} value={id}>{nameOf(id)}</option>)}
                            </optgroup>
                          )}
                          <optgroup label="All companies">
                            {tenants.filter(t => !m.candidate_tenant_ids.includes(t.id)).map(t => (
                              <option key={t.id} value={t.id}>{t.company_name || 'Unnamed company'}</option>
                            ))}
                          </optgroup>
                        </select>
                        <button
                          onClick={() => assign(m)}
                          disabled={!choice[m.id] || saving === m.id}
                          className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg text-sm text-white font-medium"
                        >
                          <Check className="w-4 h-4" />
                          {saving === m.id ? 'Assigning…' : 'Assign'}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
