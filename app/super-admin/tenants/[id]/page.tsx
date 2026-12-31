'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, UserCog, Shield, ToggleLeft, ToggleRight, Users, Activity, Save, Loader2 } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'

export default function TenantDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const dialog = useConfirmDialog()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState('')
  // The company's own WhatsApp number (migration 408); '' = the shared one.
  const [whatsappNumber, setWhatsappNumber] = useState('')
  const [whatsappMessage, setWhatsappMessage] = useState<{ ok: boolean; text: string; canForce?: boolean } | null>(null)

  // May this company use Settings → WhatsApp → Connect WhatsApp (migration 554)? null = could not check.
  const [whatsappConnect, setWhatsappConnect] = useState<boolean | null>(null)

  useEffect(() => {
    fetch(`/api/super-admin/tenants/${id}/whatsapp-connect`).then(r => r.json())
      .then(j => setWhatsappConnect(j?.success ? j.enabled : null)).catch(() => {})
  }, [id])

  const handleToggleWhatsappConnect = async () => {
    setSaving('whatsapp-connect')
    const json = await fetch(`/api/super-admin/tenants/${id}/whatsapp-connect`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !whatsappConnect }),
    }).then(r => r.json()).catch(() => null)
    if (json?.success) setWhatsappConnect(json.enabled)
    else setWhatsappMessage({ ok: false, text: json?.error || 'Could not change the switch' })
    setSaving('')
  }

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/super-admin/tenants/${id}`)
        const json = await res.json()
        if (json.success) {
          setData(json.data)
          setWhatsappNumber(json.data?.tenant?.whatsapp_number || '')
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  const handleToggleFeature = async (field: string, currentValue: boolean) => {
    setSaving(field)
    try {
      await fetch(`/api/super-admin/tenants/${id}/features`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: !currentValue }),
      })
      setData((prev: any) => ({
        ...prev,
        features: { ...prev.features, [field]: !currentValue },
      }))
    } catch (err) {
      console.error(err)
    } finally {
      setSaving('')
    }
  }

  const handleSaveWhatsapp = async (force = false) => {
    setSaving('whatsapp')
    setWhatsappMessage(null)
    try {
      const res = await fetch(`/api/super-admin/tenants/${id}/whatsapp`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ whatsapp_number: whatsappNumber, ...(force ? { force: true } : {}) }),
      })
      const json = await res.json()
      if (json.success) {
        setWhatsappNumber(json.whatsapp_number || '')
        setData((prev: { tenant: Record<string, unknown> }) => ({ ...prev, tenant: { ...prev.tenant, whatsapp_number: json.whatsapp_number } }))
        setWhatsappMessage({
          ok: true,
          text: json.whatsapp_number
            ? `Saved${json.sender_status ? ` — live in Twilio (${json.sender_status})` : ' without the Twilio check'}. Messages to ${json.whatsapp_number} now reach this company, and its sends go out from it.`
            : 'Saved. This company has no number of its own. It sends from the shared number only if it was already using it.',
        })
      } else {
        // The Twilio check failed: say why, and offer to save anyway.
        setWhatsappMessage({ ok: false, text: json.error || 'Could not save the number', canForce: json.canForce === true })
      }
    } catch {
      setWhatsappMessage({ ok: false, text: 'Could not save the number' })
    } finally {
      setSaving('')
    }
  }

  const handleImpersonate = async () => {
    try {
      const res = await fetch(`/api/super-admin/tenants/${id}/impersonate`, { method: 'POST' })
      const json = await res.json()
      if (json.success) router.push(json.redirectUrl)
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeactivate = async () => {
    if (!(await dialog.confirm({ message: 'Deactivate this tenant? All members will be suspended.', variant: 'danger', confirmText: 'Delete' }))) return
    try {
      await fetch(`/api/super-admin/tenants/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deactivate: true }),
      })
      // Reload
      const res = await fetch(`/api/super-admin/tenants/${id}`)
      const json = await res.json()
      if (json.success) setData(json.data)
    } catch (err) {
      console.error(err)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
      </div>
    )
  }

  if (!data) {
    return <div className="p-6 text-gray-400">Tenant not found</div>
  }

  const { tenant, members, features, subscription, recentActivity, usage, aiCost } = data

  const featureToggles = [
    { key: 'concierge_enabled', label: 'AI Concierge' },
    { key: 'reads_requests', label: 'Read chats into request cards' },
    { key: 'quiet_alerts', label: 'Alert a person about quiet requests' },
    { key: 'book_on_accept', label: 'Book by itself when a customer accepts' },
  ]

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link href="/super-admin/tenants" className="text-gray-400 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white">{tenant.company_name || 'Unnamed Tenant'}</h1>
            <p className="text-sm text-gray-400">{tenant.contact_email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleImpersonate}
            className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <UserCog className="w-4 h-4" />
            Impersonate
          </button>
          <button
            onClick={handleDeactivate}
            className="flex items-center gap-2 px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 text-sm font-medium rounded-lg border border-red-600/30 transition-colors"
          >
            Deactivate
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Left Column: Info + Features */}
        <div className="col-span-2 space-y-4">
          {/* Subscription */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Shield className="w-4 h-4 text-purple-400" /> Subscription
            </h2>
            {subscription ? (
              <div className="grid grid-cols-4 gap-3 text-sm">
                <div>
                  <span className="text-xs text-gray-400 block">Plan</span>
                  <span className="text-white font-medium">{subscription.plan?.name || 'Unknown'}</span>
                </div>
                <div>
                  <span className="text-xs text-gray-400 block">Status</span>
                  <span className={`font-medium ${
                    subscription.status === 'active' ? 'text-green-400' :
                    subscription.status === 'trialing' ? 'text-blue-400' :
                    subscription.status === 'past_due' ? 'text-red-400' :
                    'text-gray-400'
                  }`}>{subscription.status}</span>
                </div>
                <div>
                  <span className="text-xs text-gray-400 block">Billing</span>
                  <span className="text-white">{subscription.billing_cycle || '-'}</span>
                </div>
                <div>
                  <span className="text-xs text-gray-400 block">Period End</span>
                  <span className="text-white">{subscription.current_period_end ? new Date(subscription.current_period_end).toLocaleDateString() : '-'}</span>
                </div>
              </div>
            ) : (
              <p className="text-gray-500 text-sm">No active subscription</p>
            )}
          </div>

          {/* Feature Flags — each tile is a live toggle (cursor/hover/tooltip
              make that visible; they used to read as static status cards). */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-sm font-semibold text-white">Feature Flags</h2>
              <span className="text-xs text-gray-500">Click a tile to toggle</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {featureToggles.map(ft => {
                const enabled = features?.[ft.key] ?? false
                return (
                  <button
                    key={ft.key}
                    onClick={() => handleToggleFeature(ft.key, enabled)}
                    disabled={saving === ft.key}
                    aria-pressed={enabled}
                    title={enabled ? `Disable ${ft.label}` : `Enable ${ft.label}`}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer disabled:cursor-wait ${
                      enabled
                        ? 'bg-green-900/20 border-green-700/50 text-green-400 hover:bg-green-900/40 hover:border-green-500'
                        : 'bg-gray-800 border-gray-700 text-gray-500 hover:border-gray-500 hover:text-gray-300 hover:bg-gray-700/40'
                    }`}
                  >
                    <span>{ft.label}</span>
                    {saving === ft.key ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : enabled ? (
                      <ToggleRight className="w-5 h-5" />
                    ) : (
                      <ToggleLeft className="w-5 h-5" />
                    )}
                  </button>
                )
              })}
            </div>
            {/* Limits are no longer mirrored onto tenant_features — they come
                from the tenant's plan, so read them there rather than from a
                stale per-tenant copy. */}
          </div>

          {/* WhatsApp number — the Autoura team sets it (migration 408). */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-white mb-1">WhatsApp number</h2>
            <p className="text-xs text-gray-500 mb-3">
              A sender in the platform&apos;s Twilio account. Messages to it reach this company — first-time senders included —
              and its WhatsApp goes out from it. Leave blank to remove it: the company then sends from the shared number only if it was already using it. No new company is put on the shared number.
              Messages to a number it had before still reach this company, until another company gets that number.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="tel"
                value={whatsappNumber}
                onChange={e => setWhatsappNumber(e.target.value)}
                placeholder="+81 3 1234 5678"
                className="flex-1 px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-600"
              />
              <button
                onClick={() => handleSaveWhatsapp()}
                disabled={saving === 'whatsapp' || whatsappNumber === (tenant.whatsapp_number || '')}
                className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm rounded-lg"
              >
                {saving === 'whatsapp' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>
            {whatsappMessage && (
              <p className={`text-xs mt-2 ${whatsappMessage.ok ? 'text-green-400' : 'text-red-400'}`}>{whatsappMessage.text}</p>
            )}
            {whatsappMessage?.canForce && (
              <button
                onClick={() => handleSaveWhatsapp(true)}
                disabled={saving === 'whatsapp'}
                className="mt-2 text-xs text-amber-400 hover:text-amber-300 underline disabled:opacity-50"
              >
                Save anyway
              </button>
            )}
            <div className="mt-4 pt-3 border-t border-gray-700 flex items-center justify-between gap-4">
              <p className="text-xs text-gray-400">
                <span className="block text-sm text-white">Connect WhatsApp button</span>
                Lets this company&apos;s admins connect their own number on Meta, in Settings → WhatsApp. A number set above must be removed first.
              </p>
              <button
                onClick={handleToggleWhatsappConnect}
                disabled={saving === 'whatsapp-connect' || whatsappConnect === null}
                aria-pressed={whatsappConnect === true}
                aria-label="Connect WhatsApp button for this company"
                className={`flex items-center gap-1.5 text-sm disabled:opacity-50 ${whatsappConnect ? 'text-green-400' : 'text-gray-500 hover:text-gray-300'}`}
              >
                {whatsappConnect === null ? 'Unknown' : whatsappConnect ? 'On' : 'Off'}
                {whatsappConnect ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Members */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-400" /> Members ({members.length})
            </h2>
            <div className="space-y-2">
              {members.map((m: any) => (
                <div key={m.id} className="flex items-center justify-between px-3 py-2 bg-gray-900/50 rounded-lg">
                  <div>
                    <span className="text-sm text-white">{m.user?.full_name || m.user?.email || 'Unknown'}</span>
                    <span className="text-xs text-gray-500 ml-2">{m.user?.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      m.role === 'owner' ? 'bg-amber-900/50 text-amber-400' :
                      m.role === 'admin' ? 'bg-red-900/50 text-red-400' :
                      'bg-gray-700 text-gray-400'
                    }`}>{m.role}</span>
                    <span className={`text-xs ${m.status === 'active' ? 'text-green-400' : 'text-gray-500'}`}>{m.status}</span>
                  </div>
                </div>
              ))}
              {members.length === 0 && <p className="text-gray-500 text-sm">No members</p>}
            </div>
          </div>
        </div>

        {/* Right Column: Activity + Usage */}
        <div className="space-y-4">
          {/* Usage */}
          {usage && (
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-white mb-3">Usage (Current Period)</h2>
              <div className="space-y-2 text-sm">
                {[
                  { label: 'Quotes Created', value: usage.quotes_created },
                  { label: 'WhatsApp Messages', value: usage.whatsapp_messages_sent },
                  { label: 'Emails Fetched', value: usage.gmail_emails_fetched },
                  { label: 'PDFs Generated', value: usage.pdfs_generated },
                  { label: 'API Calls', value: usage.api_calls },
                ].map(item => (
                  <div key={item.label} className="flex items-center justify-between">
                    <span className="text-gray-400">{item.label}</span>
                    <span className="text-white font-medium">{item.value || 0}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI cost (migration 560) */}
          {aiCost && (
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-white mb-1">AI cost, last 30 days</h2>
              <p className="text-xs text-gray-500 mb-3">An estimate from list prices.</p>
              <div className="space-y-2 text-sm">
                {aiCost.kinds.map((k: { kind: string; calls: number; cost: number }) => (
                  <div key={k.kind} className="flex items-center justify-between">
                    <span className="text-gray-400">{k.kind} ({k.calls})</span>
                    <span className="text-white font-medium tabular-nums">${k.cost.toFixed(2)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-gray-700 pt-2">
                  <span className="text-gray-300">Total</span>
                  <span className="text-white font-semibold tabular-nums">${aiCost.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Activity Log */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4 text-green-400" /> Recent Activity
            </h2>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {recentActivity.map((a: any) => (
                <div key={a.id} className="text-xs border-b border-gray-700/50 pb-2">
                  <span className="text-gray-400">{a.action_type}</span>
                  {a.resource_type && <span className="text-gray-500 ml-1">on {a.resource_type}</span>}
                  <span className="text-gray-600 block">{new Date(a.created_at).toLocaleString()}</span>
                </div>
              ))}
              {recentActivity.length === 0 && <p className="text-gray-500 text-sm">No activity recorded</p>}
            </div>
          </div>

          {/* Tenant Meta */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-white mb-3">Tenant Info</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">ID</span>
                <span className="text-white font-mono text-xs">{tenant.id?.slice(0, 8)}...</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Created</span>
                <span className="text-white">{new Date(tenant.created_at).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Currency</span>
                <span className="text-white">{tenant.currency || 'EUR'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Timezone</span>
                <span className="text-white">{tenant.timezone || 'UTC'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
