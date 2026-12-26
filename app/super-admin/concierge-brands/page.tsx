'use client'

// Super-admin UI for concierge_brand_mappings — the routing table the
// concierge webhook uses to deliver AI-concierge briefs to a tenant by the
// payload's `brand` key. Backed by /api/super-admin/concierge-brands
// (GET list / POST upsert / DELETE by brand_key). Until this page existed the
// table was only editable via SQL.

import { useEffect, useState, useCallback } from 'react'
import { Waypoints, Trash2, Plus, Power, KeyRound } from 'lucide-react'

interface Mapping {
  id: string
  brand_key: string
  tenant_id: string
  active: boolean
  created_at: string
  updated_at: string
  tenants: { company_name: string | null } | null
}

// A brand's own website-webhook secret (migration 551): status only — the
// secret itself is shown once, when it is created.
interface SecretStatus {
  brand_key: string
  shared_secret_allowed: boolean
  last_own_used_at: string | null
  last_shared_used_at: string | null
  previous_secret_expires_at: string | null
}

interface TenantOption {
  id: string
  company_name: string | null
  contact_email: string | null
}

export default function ConciergeBrandsPage() {
  const [mappings, setMappings] = useState<Mapping[]>([])
  const [tenants, setTenants] = useState<TenantOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [newBrandKey, setNewBrandKey] = useState('')
  const [newTenantId, setNewTenantId] = useState('')
  const [secrets, setSecrets] = useState<Record<string, SecretStatus>>({})
  const [canStoreSecrets, setCanStoreSecrets] = useState(true)
  // The secret just created, for the one brand, until the admin closes it.
  const [shown, setShown] = useState<{ brand_key: string; secret: string; rotated: boolean } | null>(null)

  const fetchAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [mapRes, tenantRes, secretRes] = await Promise.all([
        fetch('/api/super-admin/concierge-brands'),
        fetch('/api/super-admin/tenants'),
        fetch('/api/super-admin/concierge-brands/secret'),
      ])
      const secretData = await secretRes.json().catch(() => null)
      if (secretData?.success) {
        setSecrets(Object.fromEntries((secretData.data as SecretStatus[]).map(r => [r.brand_key, r])))
        setCanStoreSecrets(secretData.can_store_secrets !== false)
      }
      const mapData = await mapRes.json()
      const tenantData = await tenantRes.json()
      if (mapData.success) setMappings(mapData.data)
      else setError(mapData.error || 'Failed to load mappings')
      if (tenantData.success) setTenants(tenantData.data)
    } catch (err: any) {
      setError(err?.message || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  const upsert = async (brand_key: string, tenant_id: string, active: boolean) => {
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/super-admin/concierge-brands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand_key, tenant_id, active }),
      })
      const data = await res.json()
      if (!data.success) {
        setError(data.error || 'Save failed')
        return false
      }
      await fetchAll()
      return true
    } catch (err: any) {
      setError(err?.message || 'Save failed')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleAdd = async () => {
    if (!newBrandKey.trim() || !newTenantId) return
    const ok = await upsert(newBrandKey, newTenantId, true)
    if (ok) {
      setNewBrandKey('')
      setNewTenantId('')
    }
  }

  const handleDelete = async (brand_key: string) => {
    if (!confirm(`Delete the mapping for "${brand_key}"?\n\nBriefs arriving with this brand key will be REJECTED (422) until it is re-mapped. The brand's own secret is deleted with it.`)) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/super-admin/concierge-brands?brand_key=${encodeURIComponent(brand_key)}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!data.success) setError(data.error || 'Delete failed')
      await fetchAll()
    } catch (err: any) {
      setError(err?.message || 'Delete failed')
    } finally {
      setSaving(false)
    }
  }

  const issueSecret = async (brand_key: string) => {
    const has = !!secrets[brand_key]
    if (!confirm(has
      ? `Replace the secret of "${brand_key}"?\n\nThe current one keeps working for 24 hours, so update the website within that time.`
      : `Create a secret for "${brand_key}"?\n\nIt is shown once. The website keeps working on the shared secret until you put the new one in it.`)) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/super-admin/concierge-brands/secret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand_key }),
      })
      const data = await res.json()
      if (!data.success) { setError(data.error || 'Could not create the secret'); return }
      setShown({ brand_key, secret: data.secret, rotated: data.rotated })
      await fetchAll()
    } catch (err: any) {
      setError(err?.message || 'Could not create the secret')
    } finally {
      setSaving(false)
    }
  }

  const setShared = async (brand_key: string, allowed: boolean) => {
    if (!allowed && !confirm(`Stop accepting the shared secret for "${brand_key}"?\n\nOnly do this once the website signs with its own secret ("Own secret last used" shows a recent time). Requests still signed with the shared secret will be refused.`)) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/super-admin/concierge-brands/secret', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand_key, shared_secret_allowed: allowed }),
      })
      const data = await res.json()
      if (!data.success) setError(data.error || 'Could not save')
      await fetchAll()
    } catch (err: any) {
      setError(err?.message || 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  const ago = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : 'never')

  const tenantLabel = (t: TenantOption) =>
    `${t.company_name || 'Unnamed'}${t.contact_email ? ` — ${t.contact_email}` : ''}`

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Concierge Brand Routing</h1>
        <p className="text-gray-400 text-sm mt-1">
          Maps an inbound brief&apos;s <code className="text-gray-300">brand</code> key to the tenant that receives it.
          A brief with an unmapped brand is rejected (422); the receiving tenant must also have the AI Concierge
          feature enabled (tenant detail page).
        </p>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 bg-red-900/40 border border-red-800 rounded-lg text-sm text-red-300">
          {error}
        </div>
      )}

      {!canStoreSecrets && (
        <div className="mb-4 px-4 py-3 bg-amber-900/40 border border-amber-800 rounded-lg text-sm text-amber-200">
          This server cannot store brand secrets yet: EVENTS_SECRET_KEY is not set. Every brand still uses the shared secret.
        </div>
      )}

      {shown && (
        <div className="mb-4 px-4 py-3 bg-blue-900/40 border border-blue-800 rounded-lg text-sm text-blue-100">
          <div className="font-medium mb-1">
            {shown.rotated ? 'New secret' : 'Secret'} for <span className="font-mono">{shown.brand_key}</span> — copy it now. It is not shown again.
          </div>
          <code className="block bg-gray-900 rounded px-3 py-2 font-mono text-xs break-all select-all">{shown.secret}</code>
          <div className="mt-2 text-xs text-blue-200">
            Put it in that website&apos;s environment as its webhook secret, then deploy the website.
            {shown.rotated && ' The previous secret keeps working for 24 hours.'}
          </div>
          <button onClick={() => setShown(null)} className="mt-2 px-3 py-1 bg-blue-700 hover:bg-blue-600 rounded text-xs text-white">
            I have copied it
          </button>
        </div>
      )}

      {/* Add / upsert */}
      <div className="flex items-center gap-3 mb-4">
        <input
          type="text"
          value={newBrandKey}
          onChange={e => setNewBrandKey(e.target.value)}
          placeholder="brand key (e.g. travel2egypt) — stored lowercase"
          className="flex-1 max-w-xs px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:border-blue-500 outline-none font-mono"
        />
        <select
          value={newTenantId}
          onChange={e => setNewTenantId(e.target.value)}
          className="flex-1 max-w-md bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white outline-none cursor-pointer"
        >
          <option value="">Select receiving tenant…</option>
          {tenants.map(t => (
            <option key={t.id} value={t.id}>{tenantLabel(t)}</option>
          ))}
        </select>
        <button
          onClick={handleAdd}
          disabled={saving || !newBrandKey.trim() || !newTenantId}
          className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg text-sm text-white font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Map brand
        </button>
      </div>

      {/* Table */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">Brand key</th>
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">Receiving tenant</th>
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">Status</th>
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">Website secret</th>
                <th className="text-left text-xs text-gray-400 font-medium px-5 py-3">Updated</th>
                <th className="text-right text-xs text-gray-400 font-medium px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {mappings.map(m => (
                <tr key={m.id} className="border-b border-gray-700/50 hover:bg-gray-750">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <Waypoints className="w-4 h-4 text-gray-500" />
                      <span className="text-sm font-mono font-medium text-white">{m.brand_key}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-300">
                    {m.tenants?.company_name || <span className="text-gray-500 font-mono text-xs">{m.tenant_id}</span>}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      m.active ? 'bg-green-900/50 text-green-400' : 'bg-gray-700 text-gray-400'
                    }`}>
                      {m.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-300">
                    {secrets[m.brand_key] ? (
                      <div className="space-y-1">
                        <div>
                          <span className="text-green-400">Own secret</span>
                          <span className="text-gray-500"> · last used {ago(secrets[m.brand_key].last_own_used_at)}</span>
                        </div>
                        <div>
                          {secrets[m.brand_key].shared_secret_allowed ? (
                            <>
                              <span className="text-amber-400">Shared secret still accepted</span>
                              <span className="text-gray-500"> · last used {ago(secrets[m.brand_key].last_shared_used_at)}</span>
                              <button onClick={() => setShared(m.brand_key, false)} disabled={saving} className="ml-2 underline text-gray-300 hover:text-white disabled:opacity-40">
                                Stop accepting
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="text-green-400">Shared secret refused</span>
                              <button onClick={() => setShared(m.brand_key, true)} disabled={saving} className="ml-2 underline text-gray-300 hover:text-white disabled:opacity-40">
                                Accept again
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="text-amber-400">Shared secret only</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-500">{new Date(m.updated_at).toLocaleDateString()}</td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => issueSecret(m.brand_key)}
                        disabled={saving || !canStoreSecrets}
                        className="p-1.5 text-gray-500 hover:text-blue-400 rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-40"
                        title={secrets[m.brand_key] ? 'Replace this brand’s secret (the current one works for 24 more hours)' : 'Create this brand’s own secret'}
                      >
                        <KeyRound className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => upsert(m.brand_key, m.tenant_id, !m.active)}
                        disabled={saving}
                        className="p-1.5 text-gray-500 hover:text-amber-400 rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-40"
                        title={m.active ? 'Deactivate (briefs with this brand will be rejected)' : 'Activate'}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(m.brand_key)}
                        disabled={saving}
                        className="p-1.5 text-gray-500 hover:text-red-400 rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-40"
                        title="Delete mapping"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {mappings.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-gray-500">
                    No brand mappings yet — add one above to route concierge briefs to a tenant.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
