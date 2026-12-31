'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Plus,
  Edit2,
  Trash2,
  X,
  User,
  Mail,
  Phone,
  Shield,
  CheckCircle,
  XCircle,
  Users,
  KeyRound,
  Activity,
  Crown,
  Briefcase,
  ClipboardList,
  Wallet,
  UserRound,
  Car,
  Building2
} from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { teamRefusal } from '@/components/team/team-refusal'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useTenant } from '@/app/contexts/TenantContext'
import { StaffCompactList, StaffTable, StaffViewSwitch } from '@/components/team/StaffViews'
import { loadStaffView, saveStaffView, type StaffView } from '@/lib/team/staff-directory-views'

interface TeamMember {
  id: string
  name: string
  email: string
  phone: string
  role: string
  /** office / guide / driver / airport_staff / hotel_staff (migration 288). */
  staff_type?: string | null
  department_id: string | null
  notes: string
  is_active: boolean
  // Set by migration 264's tenant_members trigger when this person has a
  // login account; null for directory-only people (drivers, freelancers).
  user_id: string | null
  created_at: string
  updated_at: string
}

interface Department {
  id: string
  name: string
  description?: string
  service_types?: string[]
}

// Shape of GET /api/activity's data payload (docs/ACTIVITY-SUMMARY-SPEC.md)
interface ActivitySummaryData {
  range: string
  presence: {
    last_login_at: string | null
    last_seen_at: string | null
    days: Array<{ day: string; active_minutes: number }>
  }
  output: {
    tasks_completed: number | null
    itineraries_touched: number | null
    copilot_reviewed: number | null
    copilot_sent: number | null
    messages_sent: number | null
    quotes_created: number | null
    invoices_issued: number | null
  }
  unattributed_note: string
}

type ActivityRange = 'today' | '7d' | '30d'

const ACTIVITY_RANGES: Array<{ value: ActivityRange; label: string; days: number }> = [
  { value: 'today', label: msg('Today'), days: 1 },
  { value: '7d', label: msg('7 days'), days: 7 },
  { value: '30d', label: msg('30 days'), days: 30 }
]

const ACTIVITY_FOOTNOTE =
  msg('Activity reflects work inside Autoura only. Phone calls, meetings, and off-app work are not captured.')

// 8h cap per day for the focused-time bars
const ACTIVITY_DAY_CAP_MINUTES = 8 * 60

const fmtActivityDateTime = (iso: string | null) => {
  if (!iso) return '—'
  const t = new Date(iso).getTime()
  return Number.isFinite(t)
    ? new Date(t).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '—'
}

const fmtFocusedTime = (minutes: number) =>
  `~${Math.floor(minutes / 60)}h ${minutes % 60}m`

const ROLES = [
  { value: 'owner', label: msg('Owner'), icon: Crown, color: 'bg-primary-100 text-primary-700' },
  { value: 'manager', label: msg('Manager'), icon: Briefcase, color: 'bg-blue-100 text-blue-700' },
  { value: 'coordinator', label: msg('Coordinator'), icon: ClipboardList, color: 'bg-green-100 text-green-700' },
  { value: 'sales', label: msg('Sales'), icon: Wallet, color: 'bg-amber-100 text-amber-700' },
  { value: 'guide', label: msg('Tour Guide'), icon: UserRound, color: 'bg-primary-100 text-primary-700' },
  { value: 'driver', label: msg('Driver'), icon: Car, color: 'bg-primary-100 text-primary-700' },
  { value: 'staff', label: msg('Staff'), icon: User, color: 'bg-gray-100 text-gray-700' }
]

/** The heading over a count of each: English adds an s. */
const SEVERAL: Record<string, string> = { owner: msg('Owners'), manager: msg('Managers'), coordinator: msg('Coordinators') }

export default function TeamMembersPage() {
  const i18n = useI18n()
  const { t, language, date } = i18n
  const when = (iso: string | null) => (language === 'en' || !iso ? fmtActivityDateTime(iso) : date(iso, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }))
  const dialog = useConfirmDialog()
  const [members, setMembers] = useState<TeamMember[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  // Read straight from the browser: the first paint is always the spinner, so
  // the server's HTML and the browser's cannot differ over it.
  const [viewMode, setViewMode] = useState<StaffView>(loadStaffView)
  const [showModal, setShowModal] = useState(false)
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'staff',
    staff_type: 'office',
    department_id: '',
    notes: ''
  })
  const [saving, setSaving] = useState(false)
  // A refused save (a duplicate email, a 403) left the form open in silence.
  const [saveError, setSaveError] = useState<string | null>(null)

  const { features } = useTenant()
  // column lands with migration 267; types regen follows
  const activitySummaryEnabled = (features as any)?.activity_summary_enabled === true

  // Activity Summary modal state
  const [activityMember, setActivityMember] = useState<TeamMember | null>(null)
  const [activityRange, setActivityRange] = useState<ActivityRange>('7d')
  const [activityData, setActivityData] = useState<ActivitySummaryData | null>(null)
  const [activityLoading, setActivityLoading] = useState(false)
  const [activityError, setActivityError] = useState<string | null>(null)

  useEffect(() => {
    fetchMembers()
  }, [showInactive])

  // The departments page links here as /team-members?department=<id> —
  // arrive pre-filtered. Read off window instead of useSearchParams() so
  // the page needs no Suspense boundary.
  useEffect(() => {
    const dept = new URLSearchParams(window.location.search).get('department')
    if (dept) setDepartmentFilter(dept)
  }, [])

  useEffect(() => {
    if (!activityMember) return
    let cancelled = false
    const load = async () => {
      setActivityLoading(true)
      setActivityError(null)
      try {
        const response = await fetch(
          `/api/activity?team_member_id=${activityMember.id}&range=${activityRange}`
        )
        const result = await response.json()
        if (cancelled) return
        if (response.ok && result.success) {
          setActivityData(result.data)
        } else if (response.status === 403 && result.error === 'feature_disabled') {
          // Defensive: the button is flag-gated, but the flag may have been
          // turned off since this page loaded.
          setActivityError(msg('Activity summaries are turned off for this workspace.'))
        } else {
          setActivityError(result.error || msg('Failed to load activity'))
        }
      } catch (error) {
        console.error('Error fetching activity summary:', error)
        if (!cancelled) setActivityError(msg('Failed to load activity'))
      } finally {
        if (!cancelled) setActivityLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [activityMember, activityRange])

  const openActivityModal = (member: TeamMember) => {
    setActivityData(null)
    setActivityError(null)
    setActivityRange('7d')
    setActivityMember(member)
  }

  useEffect(() => {
    fetchDepartments()
  }, [])

  const fetchDepartments = async () => {
    try {
      const response = await fetch('/api/departments')
      if (response.ok) {
        const result = await response.json()
        if (result.success) setDepartments(result.data)
      }
    } catch (error) {
      console.error('Error fetching departments:', error)
    }
  }

  const departmentName = (id: string | null) =>
    id ? departments.find(d => d.id === id)?.name : undefined

  const fetchMembers = async () => {
    try {
      const params = new URLSearchParams()
      if (!showInactive) params.append('active', 'true')
      
      const response = await fetch(`/api/team-members?${params}`)
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setMembers(result.data)
        }
      }
    } catch (error) {
      console.error('Error fetching team members:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const url = editingMember 
        ? `/api/team-members/${editingMember.id}`
        : '/api/team-members'
      
      const response = await fetch(url, {
        method: editingMember ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        // coerce empty department to null (avoids inserting '' into a uuid column)
        body: JSON.stringify({ ...formData, department_id: formData.department_id || null })
      })

      if (response.ok) {
        setSaveError(null)
        setShowModal(false)
        setEditingMember(null)
        resetForm()
        fetchMembers()
      } else {
        const data = await response.json().catch(() => null)
        setSaveError(data?.error ? teamRefusal(i18n, data.error) : t('Could not save ({code})', { code: response.status }))
      }
    } catch (error) {
      console.error('Error saving team member:', error)
      setSaveError(t('Could not save — check your connection and try again'))
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (member: TeamMember) => {
    setEditingMember(member)
    setFormData({
      name: member.name || '',
      email: member.email || '',
      phone: member.phone || '',
      role: member.role || 'staff',
      staff_type: member.staff_type || 'office',
      department_id: member.department_id || '',
      notes: member.notes || ''
    })
    setSaveError(null)
    setShowModal(true)
  }

  const handleDelete = async (member: TeamMember) => {
    if (!(await dialog.confirm({ message: t('Are you sure you want to deactivate {name}?', { name: member.name }), variant: 'danger', confirmText: t('Deactivate') }))) return

    try {
      const response = await fetch(`/api/team-members/${member.id}`, {
        method: 'DELETE'
      })
      if (response.ok) {
        fetchMembers()
      }
    } catch (error) {
      console.error('Error deleting team member:', error)
    }
  }

  const handleReactivate = async (member: TeamMember) => {
    try {
      const response = await fetch(`/api/team-members/${member.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: true })
      })
      if (response.ok) {
        fetchMembers()
      }
    } catch (error) {
      console.error('Error reactivating team member:', error)
    }
  }

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      phone: '',
      role: 'staff',
      staff_type: 'office',
      department_id: '',
      notes: ''
    })
    setSaveError(null)
  }

  const openAddModal = () => {
    setEditingMember(null)
    resetForm()
    setShowModal(true)
  }

  const getRoleConfig = (role: string) => {
    return ROLES.find(r => r.value === role) || ROLES[ROLES.length - 1]
  }

  const filteredMembers = members.filter(member => {
    const matchesSearch = 
      member.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      member.email?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole = !roleFilter || member.role === roleFilter
    const matchesDepartment = !departmentFilter || member.department_id === departmentFilter
    return matchesSearch && matchesRole && matchesDepartment
  })

  const changeView = (view: StaffView) => {
    setViewMode(view)
    saveStaffView(view)
  }

  const clearFilters = () => {
    setSearchTerm('')
    setRoleFilter('')
    setDepartmentFilter('')
  }

  const viewProps = {
    members: filteredMembers,
    roleConfig: getRoleConfig,
    departmentName,
    onActivity: activitySummaryEnabled ? openActivityModal : undefined,
    onEdit: handleEdit,
    onDeactivate: handleDelete,
    onReactivate: handleReactivate
  }

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-7xl flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-7xl space-y-5">
      {/* Toolbar */}
      <div className="flex items-center justify-end gap-3">
        <StaffViewSwitch view={viewMode} onChange={changeView} />
        <button
          onClick={openAddModal}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          {t('Add Member')}
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="h-4 w-4 text-gray-400" />
            <span className="text-xs text-gray-500">{t('Total Members')}</span>
          </div>
          <p className="text-2xl font-semibold text-gray-900">{members.filter(m => m.is_active).length}</p>
        </div>
        {ROLES.slice(0, 3).map(role => {
          const count = members.filter(m => m.role === role.value && m.is_active).length
          return (
            <div key={role.value} className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <role.icon className="w-4 h-4 text-gray-500" />
                <span className="text-xs text-gray-500">{language === 'en' ? `${role.label}s` : t(SEVERAL[role.value])}</span>
              </div>
              <p className="text-2xl font-semibold text-gray-900">{count}</p>
            </div>
          )
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-3">
        <div className="relative flex-1 md:min-w-[12rem] max-w-sm">
          <input
            type="text"
            placeholder={t('Search team members...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-4 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
        >
          <option value="">{t('All Roles')}</option>
          {ROLES.map(role => (
            <option key={role.value} value={role.value}>{t(role.label)}</option>
          ))}
        </select>

        {departments.length > 0 && (
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
          >
            <option value="">{t('All Departments')}</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        )}

        <Link
          href="/settings/departments"
          className="text-sm text-primary-500 hover:text-primary-700 hover:underline whitespace-nowrap"
        >
          {t('Manage departments')}
        </Link>

        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="rounded border-gray-300 text-primary-500 focus:ring-primary-500"
          />
          {t('Show inactive')}
        </label>
      </div>

      {/* Team Members: the same people in the chosen view */}
      {filteredMembers.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
          <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">
            {members.length > 0 ? t('No team members match your search or filters') : t('No team members found')}
          </p>
          <button
            onClick={members.length > 0 ? clearFilters : openAddModal}
            className="mt-3 text-sm text-primary-500 hover:underline"
          >
            {members.length > 0 ? t('Clear search and filters') : t('Add your first team member')}
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <StaffTable {...viewProps} />
      ) : viewMode === 'compact' ? (
        <StaffCompactList {...viewProps} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredMembers.map(member => {
            const roleConfig = getRoleConfig(member.role)
            return (
              <div 
                key={member.id} 
                className={`bg-white border rounded-lg p-3 ${member.is_active ? 'border-gray-200' : 'border-gray-200 opacity-60'}`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 shrink-0 bg-gray-100 rounded-full flex items-center justify-center">
                      <roleConfig.icon className="w-4 h-4 text-gray-600" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900">{member.name}</h3>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${roleConfig.color}`}>
                        {t(roleConfig.label)}
                      </span>
                      {departmentName(member.department_id) && (
                        <span className="ml-1 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600">
                          <Building2 className="w-3 h-3 mr-1" />{departmentName(member.department_id)}
                        </span>
                      )}
                      {member.user_id && (
                        <span
                          className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-primary-50 text-primary-700"
                          title={t('This person has a login account')}
                        >
                          <KeyRound className="h-3 w-3" />
                          {t('Has login')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {member.is_active ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-gray-400" />
                    )}
                  </div>
                </div>

                <div className="space-y-1 mb-2">
                  {member.email && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                      <Mail className="h-3 w-3 shrink-0 text-gray-400" />
                      <span className="truncate">{member.email}</span>
                    </div>
                  )}
                  {member.phone && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                      <Phone className="h-3 w-3 shrink-0 text-gray-400" />
                      <span>{member.phone}</span>
                    </div>
                  )}
                </div>

                {member.notes && (
                  <p className="text-xs text-gray-500 mb-2 line-clamp-1">{member.notes}</p>
                )}

                <div className="flex items-center gap-1 pt-2 border-t border-gray-100">
                  {activitySummaryEnabled && member.user_id && (
                    <button
                      onClick={() => openActivityModal(member)}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded transition-colors"
                    >
                      <Activity className="h-3 w-3" />
                      {t('Activity')}
                    </button>
                  )}
                  <button
                    onClick={() => handleEdit(member)}
                    className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded transition-colors"
                  >
                    <Edit2 className="h-3 w-3" />
                    {t('Edit')}
                  </button>
                  {member.is_active ? (
                    <button
                      onClick={() => handleDelete(member)}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 rounded transition-colors"
                    >
                      <Trash2 className="h-3 w-3" />
                      {t('Deactivate')}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleReactivate(member)}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50 rounded transition-colors"
                    >
                      <CheckCircle className="h-3 w-3" />
                      {t('Reactivate')}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingMember ? t('Edit Team Member') : t('Add Team Member')}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              {saveError && (
                <div className="p-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">{saveError}</div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('Name')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder={t('John Doe')}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Email')}</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder={t('john@example.com')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Phone')}</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder={t('+ country code and number')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Role')}</label>
                <select
                  value={formData.role}
                  // A driver or guide is usually that kind of staff too.
                  onChange={(e) => setFormData({
                    ...formData,
                    role: e.target.value,
                    staff_type: e.target.value === 'driver' ? 'driver' : e.target.value === 'guide' ? 'guide' : formData.staff_type,
                  })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                >
                  {ROLES.map(role => (
                    <option key={role.value} value={role.value}>{t(role.label)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Staff type')}</label>
                {/* What the assignment pickers read: a Driver here is offered
                    when a trip or vehicle needs a driver. It was never set, so
                    every member was office staff and no driver appeared. */}
                <select
                  value={formData.staff_type}
                  onChange={(e) => setFormData({ ...formData, staff_type: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                >
                  <option value="office">{t('Office')}</option>
                  <option value="guide">{t('Guide')}</option>
                  <option value="driver">{t('Driver')}</option>
                  <option value="airport_staff">{t('Airport staff')}</option>
                  <option value="hotel_staff">{t('Hotel staff')}</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Department')}</label>
                <select
                  value={formData.department_id}
                  onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                >
                  <option value="">{t('— No department —')}</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Notes')}</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  rows={3}
                  placeholder={t('Additional notes...')}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
                >
                  {saving ? t('Saving...') : editingMember ? t('Update') : t('Add Member')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Activity Summary Modal */}
      {activityMember && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">
                {t('{name} — Activity', { name: activityMember.name })}
              </h2>
              <button
                onClick={() => setActivityMember(null)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Range selector */}
              <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
                {ACTIVITY_RANGES.map(r => (
                  <button
                    key={r.value}
                    onClick={() => setActivityRange(r.value)}
                    className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      activityRange === r.value
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {t(r.label)}
                  </button>
                ))}
              </div>

              {activityLoading ? (
                <div className="flex items-center justify-center py-10">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
                </div>
              ) : activityError ? (
                <p className="text-sm text-gray-500 text-center py-8">{t(activityError)}</p>
              ) : activityData ? (
                <>
                  {/* Presence */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">{t('Last login')}</span>
                      <span className="font-medium text-gray-700">
                        {when(activityData.presence.last_login_at)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">{t('Last seen')}</span>
                      <span className="font-medium text-gray-700">
                        {when(activityData.presence.last_seen_at)}
                      </span>
                    </div>
                  </div>

                  {/* Focused-time strip */}
                  {(() => {
                    const rangeDays =
                      ACTIVITY_RANGES.find(r => r.value === activityRange)?.days ?? 7
                    const byDay = new Map(
                      activityData.presence.days.map(d => [d.day, d.active_minutes])
                    )
                    const cells = Array.from({ length: rangeDays }, (_, i) => {
                      const day = new Date(Date.now() - (rangeDays - 1 - i) * 86400000)
                        .toISOString()
                        .slice(0, 10)
                      return { day, minutes: byDay.get(day) ?? 0 }
                    })
                    const total = activityData.presence.days.reduce(
                      (sum, d) => sum + d.active_minutes,
                      0
                    )
                    return (
                      <div>
                        <div className="flex items-end gap-1 h-16">
                          {cells.map(cell => (
                            <div
                              key={cell.day}
                              className="flex-1 flex flex-col justify-end h-full"
                              title={`${cell.day}: ${cell.minutes}m`}
                            >
                              <div
                                className="w-full rounded-sm bg-primary-500"
                                style={{
                                  height: `${Math.max(
                                    cell.minutes > 0 ? 4 : 2,
                                    Math.round(
                                      (Math.min(cell.minutes, ACTIVITY_DAY_CAP_MINUTES) /
                                        ACTIVITY_DAY_CAP_MINUTES) *
                                        64
                                    )
                                  )}px`,
                                  opacity: cell.minutes > 0 ? 1 : 0.15
                                }}
                              />
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-gray-500 mt-1.5">
                          {t('{time} focused time', { time: fmtFocusedTime(total) })}
                        </p>
                      </div>
                    )
                  })()}

                  {/* Output tiles */}
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        [msg('Tasks completed'), activityData.output.tasks_completed],
                        [msg('Itineraries touched'), activityData.output.itineraries_touched],
                        [msg('Messages sent'), activityData.output.messages_sent],
                        [msg('Quotes created'), activityData.output.quotes_created],
                        [msg('Invoices issued'), activityData.output.invoices_issued],
                        [msg('Copilot reviewed'), activityData.output.copilot_reviewed],
                        [msg('Copilot sent'), activityData.output.copilot_sent]
                      ] as Array<[string, number | null]>
                    ).map(([label, value]) => (
                      <div
                        key={label}
                        className="bg-gray-50 border border-gray-200 rounded-lg p-2.5"
                      >
                        <p className="text-xs text-gray-500">{t(label)}</p>
                        <p className="text-lg font-semibold text-gray-900">
                          {value === null ? '—' : value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-gray-400">{t(ACTIVITY_FOOTNOTE)}</p>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="text-center pt-4">
        <p className="text-xs text-gray-400">{t('© {year} Autoura Operations System', { year: new Date().getFullYear() })}</p>
      </div>
    </div>
  )
}