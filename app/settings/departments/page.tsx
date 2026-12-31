'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Lock,
  AlertCircle,
  X,
  Info,
  Users,
} from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { serviceTypeName, teamRefusal } from '@/components/team/team-refusal'
import {
  ROUTABLE_SERVICE_TYPES,
  BACK_OFFICE_SERVICE_TYPES,
  ALL_SERVICE_TYPES,
  normalizeServiceType,
} from '@/lib/service-types'

const CURATED_TYPE_VALUES = new Set(ALL_SERVICE_TYPES.map(t => t.value))

interface Department {
  id: string
  tenant_id: string | null
  name: string
  description: string | null
  service_types: string[] | null
  is_active: boolean | null
}

interface TeamMember {
  id: string
  name?: string | null
  department_id: string | null
}

const EMPTY_FORM = { name: '', description: '', service_types: [] as string[], is_active: true }

export default function DepartmentsSettingsPage() {
  const i18n = useI18n()
  const { t, tn, language } = i18n
  const [departments, setDepartments] = useState<Department[]>([])
  const [members, setMembers] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Department | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const [confirmDelete, setConfirmDelete] = useState<Department | null>(null)
  // Where the deleted department's members and tasks go ('none' = no department).
  const [moveTo, setMoveTo] = useState('none')

  useEffect(() => {
    loadAll()
  }, [])

  const loadAll = async () => {
    try {
      const [deptRes, memberRes] = await Promise.all([
        fetch('/api/departments?includeInactive=true'),
        fetch('/api/team-members'),
      ])
      const deptData = await deptRes.json()
      const memberData = await memberRes.json()

      if (deptData.success) setDepartments(deptData.data || [])
      if (memberData.success) setMembers(memberData.data || [])
    } catch {
      setError(msg('Could not load departments'))
    } finally {
      setLoading(false)
    }
  }

  /** Built-in departments are shared platform-wide and read-only to tenants. */
  const isBuiltIn = (dept: Department) => dept.tenant_id === null

  const memberCount = (deptId: string) =>
    members.filter(m => m.department_id === deptId).length

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError(null)
    setShowModal(true)
  }

  const openEdit = (dept: Department) => {
    setEditing(dept)
    setForm({
      name: dept.name,
      description: dept.description || '',
      service_types: dept.service_types || [],
      is_active: dept.is_active !== false,
    })
    setError(null)
    setShowModal(true)
  }

  // A routable type claimed by another ACTIVE department: task routing is
  // first-match, so double-claiming silently routes to one of them. The pill
  // is disabled and says who owns it; the API rejects it too.
  const claimedBy = (value: string): string | null => {
    for (const dept of departments) {
      if (editing && dept.id === editing.id) continue
      if (dept.is_active === false) continue
      if ((dept.service_types || []).includes(value)) return dept.name
    }
    return null
  }

  const toggleServiceType = (value: string) => {
    setForm(prev => ({
      ...prev,
      service_types: prev.service_types.includes(value)
        ? prev.service_types.filter(t => t !== value)
        : [...prev.service_types, value],
    }))
  }

  // Custom service types (B-item 5): normalized EXACTLY like the server
  // sanitizer so what appears on the card is what routing will match, and
  // subject to the same one-active-owner exclusivity as the curated types.
  const [customTypeInput, setCustomTypeInput] = useState('')
  const [customTypeNotice, setCustomTypeNotice] = useState<string | null>(null)

  const addCustomServiceType = () => {
    const cleaned = normalizeServiceType(customTypeInput)
    if (!cleaned) {
      setCustomTypeNotice(t('Type a name — letters, numbers, spaces or dashes.'))
      return
    }
    if (form.service_types.includes(cleaned)) {
      setCustomTypeNotice(t('Already on this department: {type}', { type: cleaned }))
      return
    }
    const owner = claimedBy(cleaned)
    if (owner) {
      setCustomTypeNotice(t('"{type}" is already handled by {department} — tasks route to one department per service type.', { type: cleaned, department: owner }))
      return
    }
    setCustomTypeNotice(null)
    setCustomTypeInput('')
    setForm(prev => ({ ...prev, service_types: [...prev.service_types, cleaned] }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)

    try {
      const response = await fetch(
        editing ? `/api/departments/${editing.id}` : '/api/departments',
        {
          method: editing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        }
      )
      const result = await response.json().catch(() => ({}))

      if (!response.ok || result.success === false) {
        setError(result.error ? teamRefusal(i18n, result.error) : t('Could not save the department'))
        return
      }

      setShowModal(false)
      setEditing(null)
      setForm(EMPTY_FORM)
      setNotice(editing ? t('Department updated') : t('Department created'))
      await loadAll()
    } catch {
      setError(t('Could not save the department'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) return
    setSaving(true)
    setError(null)

    try {
      const response = await fetch(
        `/api/departments/${confirmDelete.id}?reassign_to=${encodeURIComponent(moveTo)}`,
        { method: 'DELETE' }
      )
      const result = await response.json().catch(() => ({}))

      if (!response.ok || result.success === false) {
        setError(result.error ? teamRefusal(i18n, result.error) : t('Could not delete the department'))
        return
      }

      const movedMembers: number = result.moved?.team_members || 0
      const movedTasks: number = result.moved?.tasks || 0
      const target = departments.find(d => d.id === moveTo)
      const unrouted: string[] = result.unrouted || []
      const parts = [
        movedMembers > 0 ? tn(movedMembers, { one: '{count} team member', other: '{count} team members' }) : '',
        movedTasks > 0 ? tn(movedTasks, { one: '{count} task', other: '{count} tasks' }) : '',
      ].filter(Boolean)
      const what = parts.length === 2 ? t('{a} and {b}', { a: parts[0], b: parts[1] }) : parts[0]
      setNotice([
        t('Department deleted.'),
        !what ? '' : target ? t('{what} moved to {department}.', { what, department: target.name }) : t('{what} left with no department.', { what }),
        unrouted.length ? t('No department now handles: {types}.', { types: unrouted.map(type => language === 'en' ? type : serviceTypeName(i18n, type)).join(', ') }) : '',
      ].filter(Boolean).join(' '))
      setConfirmDelete(null)
      await loadAll()
    } catch {
      setError(t('Could not delete the department'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl flex items-center gap-2 text-gray-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        {t('Loading departments…')}
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      <div className="flex items-center justify-end mb-6">
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t('New department')}
        </button>
      </div>

      <div className="mb-4 flex gap-2 items-start p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-900">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>
          {t("Service types decide which department a generated task goes to. When an itinerary generates tasks, each one is routed to the department that handles its service type — so a service type no department covers produces an unassigned task.")}{' '}
          <Link href="/settings/staff-directory" className="underline font-medium">
            {t('Assign staff to departments')}
          </Link>
          .
        </p>
      </div>

      {notice && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800 flex justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} aria-label={t('Dismiss')}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && !showModal && !confirmDelete && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{t(error)}</span>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-200">
        {departments.length === 0 && (
          <p className="p-6 text-sm text-gray-500">{t('No departments yet.')}</p>
        )}

        {departments.map(dept => (
          <div key={dept.id} className="p-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-gray-900">{dept.name}</span>
                {isBuiltIn(dept) && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-600 border border-gray-200">
                    <Lock className="w-3 h-3" />
                    {t('Built-in')}
                  </span>
                )}
                {dept.is_active === false && (
                  <span className="px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-700 border border-amber-200">
                    {t('Inactive')}
                  </span>
                )}
                {/* A real popover, not a title tooltip: the load already
                    fetched the members to count them — show the names too
                    (A-item 21). The count LOOKS interactive (icon + dotted
                    underline) so the hover is discoverable, and clicking
                    jumps to the team list pre-filtered to this department. */}
                <Link
                  href={`/settings/staff-directory?department=${dept.id}`}
                  className="relative group inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 underline decoration-dotted underline-offset-2"
                >
                  <Users className="w-3 h-3" />
                  {tn(memberCount(dept.id), { one: '{count} member', other: '{count} members' })}
                  {memberCount(dept.id) > 0 && (
                    <span className="absolute left-0 top-full mt-1 z-10 hidden group-hover:block group-focus-visible:block bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2 min-w-[10rem]">
                      {members
                        .filter(m => m.department_id === dept.id)
                        .map(m => (
                          <span key={m.id} className="block text-xs text-gray-700 whitespace-nowrap py-0.5">
                            {m.name || t('Unnamed member')}
                          </span>
                        ))}
                    </span>
                  )}
                </Link>
              </div>

              {dept.description && (
                <p className="text-sm text-gray-600 mt-1">{dept.description}</p>
              )}

              <div className="flex flex-wrap gap-1 mt-2">
                {(dept.service_types || []).length === 0 && (
                  <span className="text-xs text-gray-400">{t('No service types — receives no generated tasks')}</span>
                )}
                {(dept.service_types || []).map(type => (
                  <span
                    key={type}
                    className="px-2 py-0.5 rounded text-xs bg-primary-500/10 text-primary-700 border border-primary-500/20"
                  >
                    {serviceTypeName(i18n, type)}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {/* Migration 327 localized the built-ins — every department the
                  tenant sees is now their own row, so every one is editable.
                  isBuiltIn survives only as a guard for a stray NULL-tenant
                  row, which the API would refuse to write anyway. */}
              {isBuiltIn(dept) ? (
                <span className="text-xs text-gray-400 px-2">{t('Shared platform-wide')}</span>
              ) : (
                <>
                  <button
                    onClick={() => openEdit(dept)}
                    className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
                    aria-label={t('Edit {name}', { name: dept.name })}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => { setError(null); setMoveTo('none'); setConfirmDelete(dept) }}
                    className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    aria-label={t('Delete {name}', { name: dept.name })}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create / edit modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              {editing ? t('Edit {name}', { name: editing.name }) : t('New department')}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="dept-name" className="block text-sm font-medium text-gray-700 mb-1">
                  {t('Name')}
                </label>
                <input
                  id="dept-name"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  required
                  maxLength={100}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>

              <div>
                <label htmlFor="dept-description" className="block text-sm font-medium text-gray-700 mb-1">
                  {t('Description')} <span className="text-gray-400 font-normal">{t('(optional)')}</span>
                </label>
                <input
                  id="dept-description"
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>

              <fieldset>
                <legend className="block text-sm font-medium text-gray-700 mb-1">
                  {t('Service types handled')}
                </legend>
                <p className="text-xs text-gray-500 mb-2">
                  {t('Tasks generated for these services route to this department.')}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {ROUTABLE_SERVICE_TYPES.map(type => {
                    const owner = form.service_types.includes(type.value) ? null : claimedBy(type.value)
                    return (
                      <label
                        key={type.value}
                        className={`flex items-center gap-2 text-sm ${owner ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700'}`}
                        title={owner ? t('Already handled by {department} — tasks route to one department per service type', { department: owner }) : undefined}
                      >
                        <input
                          type="checkbox"
                          checked={form.service_types.includes(type.value)}
                          disabled={!!owner}
                          onChange={() => toggleServiceType(type.value)}
                          className="rounded border-gray-300 text-primary-500 focus:ring-primary-500 disabled:opacity-40"
                        />
                        {t(type.label)}
                        {owner && <span className="text-xs text-gray-400">· {owner}</span>}
                      </label>
                    )
                  })}
                </div>

                {/* Custom types (B-item 5): the tenant's own vocabulary —
                    routing matches whatever the department owns. */}
                <p className="text-xs text-gray-500 mt-3 mb-2">
                  {t('Custom service types. Tasks whose service type matches route here too — useful when your services carry your own categories.')}
                </p>
                {form.service_types.filter(t => !CURATED_TYPE_VALUES.has(t)).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {form.service_types.filter(type => !CURATED_TYPE_VALUES.has(type)).map(type => (
                      <span key={type} className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#e8ede3] text-[#4a5c35] rounded text-xs font-mono">
                        {type}
                        <button
                          type="button"
                          aria-label={t('Remove {name}', { name: type })}
                          onClick={() => toggleServiceType(type)}
                          className="hover:text-red-700"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customTypeInput}
                    onChange={e => { setCustomTypeInput(e.target.value); setCustomTypeNotice(null) }}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomServiceType() } }}
                    placeholder={t('Add custom service type')}
                    className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                  <button
                    type="button"
                    onClick={addCustomServiceType}
                    className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                  >
                    {t('Add')}
                  </button>
                </div>
                {customTypeInput && normalizeServiceType(customTypeInput) !== customTypeInput.trim() && (
                  <p className="text-xs text-gray-500 mt-1">
                    {t('Will be saved as:')} <span className="font-mono">{normalizeServiceType(customTypeInput) || '—'}</span>
                  </p>
                )}
                {customTypeNotice && (
                  <p className="text-xs text-amber-700 mt-1">{customTypeNotice}</p>
                )}

                <p className="text-xs text-gray-500 mt-3 mb-2">
                  {t('Back-office work. No itinerary service produces these, so they never generate tasks — they only describe what the department does.')}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {BACK_OFFICE_SERVICE_TYPES.map(type => (
                    <label key={type.value} className="flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={form.service_types.includes(type.value)}
                        onChange={() => toggleServiceType(type.value)}
                        className="rounded border-gray-300 text-primary-500 focus:ring-primary-500"
                      />
                      {t(type.label)}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={e => setForm({ ...form, is_active: e.target.checked })}
                  className="rounded border-gray-300 text-primary-500 focus:ring-primary-500"
                />
                {t('Active — inactive departments stay on existing records but are hidden from pickers')}
              </label>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setError(null) }}
                  className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 text-sm"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editing ? t('Save changes') : t('Create department')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              {t('Delete {name}?', { name: confirmDelete.name })}
            </h2>
            {(() => {
              // Where its people and tasks go. Any active department may take
              // them, the shared built-in ones included; its service types go
              // too, but only to one of this company's own departments.
              const targets = departments.filter(d => d.id !== confirmDelete.id && d.is_active !== false)
              const target = targets.find(d => d.id === moveTo)
              const types = confirmDelete.is_active === false ? [] : confirmDelete.service_types || []
              const typeNames = types.map(type => (language === 'en' ? type : serviceTypeName(i18n, type))).join(', ')
              const count = memberCount(confirmDelete.id)
              return (
                <div className="space-y-3 mb-4">
                  <p className="text-sm text-gray-600">
                    {count > 0
                      ? tn(count, { one: '{count} team member is filed here, and tasks may be too.', other: '{count} team members are filed here, and tasks may be too.' })
                      : t('Nobody is filed here, but tasks may be.')}{' '}
                    {t('Choose where they go.')}
                  </p>
                  <label className="block text-sm text-gray-700">
                    {t('Move its members and tasks to')}
                    <select
                      value={moveTo}
                      onChange={e => setMoveTo(e.target.value)}
                      className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                    >
                      <option value="none">{t('No department')}</option>
                      {targets.map(d => (
                        <option key={d.id} value={d.id}>
                          {d.name}{isBuiltIn(d) ? t(' (built-in)') : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  {types.length > 0 && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                      {target && !isBuiltIn(target)
                        ? t('Its service types ({types}) move to {department} too.', { types: typeNames, department: target.name })
                        : t('Its service types ({types}) will no longer be handled by any of your departments.', { types: typeNames })}
                    </p>
                  )}
                </div>
              )
            })()}

            {error && (
              <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setConfirmDelete(null); setError(null) }}
                className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                {t('Cancel')}
              </button>
              <button
                onClick={handleDelete}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 text-sm"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {t('Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
