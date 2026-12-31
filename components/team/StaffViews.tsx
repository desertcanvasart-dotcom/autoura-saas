'use client'

import { useState } from 'react'
import {
  Activity,
  ArrowUpDown,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Edit2,
  KeyRound,
  LayoutGrid,
  List,
  Table2,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import {
  DEFAULT_STAFF_SORT,
  nextStaffSort,
  sortStaff,
  type StaffSort,
  type StaffSortField,
  type StaffView,
} from '@/lib/team/staff-directory-views'

// The Staff Directory's view switch, its table and its compact list. The page
// owns the people, the filters and the actions, so every view has the same ones.

interface StaffRow {
  id: string
  name: string
  email: string | null
  phone: string | null
  role: string
  department_id: string | null
  notes: string | null
  is_active: boolean
  user_id: string | null
}

interface StaffViewProps<T extends StaffRow> {
  members: T[]
  roleConfig: (role: string) => { label: string; icon: LucideIcon; color: string }
  departmentName: (id: string | null) => string | undefined
  /** Left out when Activity Summaries are off. */
  onActivity?: (member: T) => void
  onEdit: (member: T) => void
  onDeactivate: (member: T) => void
  onReactivate: (member: T) => void
}

const VIEW_BUTTONS: Array<{ view: StaffView; title: string; icon: LucideIcon }> = [
  { view: 'table', title: msg('Table View'), icon: Table2 },
  { view: 'cards', title: msg('Card View'), icon: LayoutGrid },
  { view: 'compact', title: msg('Compact View'), icon: List },
]

export function StaffViewSwitch({ view, onChange }: { view: StaffView; onChange: (view: StaffView) => void }) {
  const { t } = useI18n()
  return (
    <div role="group" aria-label={t('View')} className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
      {VIEW_BUTTONS.map(b => (
        <button
          key={b.view}
          type="button"
          onClick={() => onChange(b.view)}
          aria-pressed={view === b.view}
          aria-label={t(b.title)}
          title={t(b.title)}
          className={`p-1.5 rounded ${view === b.view ? 'bg-white shadow text-primary-600' : 'text-gray-500 hover:text-gray-700'}`}
        >
          <b.icon className="w-4 h-4" />
        </button>
      ))}
    </div>
  )
}

function RowActions<T extends StaffRow>({ member, onActivity, onEdit, onDeactivate, onReactivate }: { member: T } & Pick<StaffViewProps<T>, 'onActivity' | 'onEdit' | 'onDeactivate' | 'onReactivate'>) {
  const { t } = useI18n()
  const button = 'p-1.5 rounded-lg text-gray-400 transition-colors'
  return (
    <div className="flex items-center justify-end gap-1 shrink-0">
      {onActivity && member.user_id && (
        <button type="button" onClick={() => onActivity(member)} title={t('Activity')} aria-label={t('Activity of {name}', { name: member.name })} className={`${button} hover:text-gray-700 hover:bg-gray-100`}>
          <Activity className="w-4 h-4" />
        </button>
      )}
      <button type="button" onClick={() => onEdit(member)} title={t('Edit')} aria-label={t('Edit {name}', { name: member.name })} className={`${button} hover:text-primary-600 hover:bg-primary-50`}>
        <Edit2 className="w-4 h-4" />
      </button>
      {member.is_active ? (
        <button type="button" onClick={() => onDeactivate(member)} title={t('Deactivate')} aria-label={t('Deactivate {name}', { name: member.name })} className={`${button} hover:text-red-600 hover:bg-red-50`}>
          <Trash2 className="w-4 h-4" />
        </button>
      ) : (
        <button type="button" onClick={() => onReactivate(member)} title={t('Reactivate')} aria-label={t('Reactivate {name}', { name: member.name })} className={`${button} hover:text-green-600 hover:bg-green-50`}>
          <CheckCircle className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

function HasLogin() {
  const { t } = useI18n()
  return (
    <span title={t('This person has a login account')} className="shrink-0 text-primary-600">
      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">{t('Has login')}</span>
    </span>
  )
}

function SortHeader({ field, label, sort, onSort }: { field: StaffSortField; label: string; sort: StaffSort; onSort: (field: StaffSortField) => void }) {
  const { t } = useI18n()
  const active = sort.field === field
  const Icon = !active ? ArrowUpDown : sort.direction === 'asc' ? ChevronUp : ChevronDown
  return (
    <th className="text-left px-3 py-3" aria-sort={!active ? undefined : sort.direction === 'asc' ? 'ascending' : 'descending'}>
      <button type="button" onClick={() => onSort(field)} className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
        {label} <Icon className={`w-3.5 h-3.5 ${active ? 'text-primary-600' : 'text-gray-400'}`} />
      </button>
    </th>
  )
}

export function StaffTable<T extends StaffRow>({ members, roleConfig, departmentName, ...actions }: StaffViewProps<T>) {
  const { t } = useI18n()
  const [sort, setSort] = useState<StaffSort>(DEFAULT_STAFF_SORT)
  const sortProps = { sort, onSort: (field: StaffSortField) => setSort(nextStaffSort(sort, field)) }
  const rows = sortStaff(members, sort, { role: r => t(roleConfig(r).label), department: departmentName })
  const empty = <span className="text-gray-400">—</span>

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
      <table className="w-full whitespace-nowrap">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200">
            <SortHeader field="name" label={t('Name')} {...sortProps} />
            <SortHeader field="role" label={t('Role')} {...sortProps} />
            <SortHeader field="department" label={t('Department')} {...sortProps} />
            <th className="text-left px-3 py-3 text-xs font-semibold text-gray-600">{t('Contact')}</th>
            <SortHeader field="status" label={t('Status')} {...sortProps} />
            {/* Stays in sight when a narrow screen scrolls the table sideways. */}
            <th className="sticky right-0 border-l border-gray-100 bg-gray-50 text-right px-3 py-3 text-xs font-semibold text-gray-600">{t('Actions')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map(member => {
            const role = roleConfig(member.role)
            return (
              <tr key={member.id} className="group hover:bg-gray-50 text-sm text-gray-600">
                <td className="px-3 py-2.5">
                  <span className={`flex items-center gap-1.5 font-medium ${member.is_active ? 'text-gray-900' : 'text-gray-500'}`}>
                    <span className="max-w-[12rem] truncate" title={member.name}>{member.name}</span>
                    {member.user_id && <HasLogin />}
                  </span>
                  {member.notes && <span className="block max-w-[12rem] truncate text-xs text-gray-500" title={member.notes}>{member.notes}</span>}
                </td>
                <td className="px-3 py-2.5">
                  <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${role.color}`}>{t(role.label)}</span>
                </td>
                <td className="px-3 py-2.5">{departmentName(member.department_id) || empty}</td>
                <td className="px-3 py-2.5">
                  {member.email && <span className="block max-w-[12rem] truncate" title={member.email}>{member.email}</span>}
                  {member.phone && <span className="block text-xs text-gray-500">{member.phone}</span>}
                  {!member.email && !member.phone && empty}
                </td>
                <td className="px-3 py-2.5">
                  <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${member.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                    {member.is_active ? t('Active') : t('Inactive')}
                  </span>
                </td>
                <td className="sticky right-0 border-l border-gray-100 bg-white group-hover:bg-gray-50 px-3 py-2.5"><RowActions member={member} {...actions} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function StaffCompactList<T extends StaffRow>({ members, roleConfig, departmentName, ...actions }: StaffViewProps<T>) {
  const { t } = useI18n()
  return (
    <ul className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-100">
      {members.map(member => {
        const role = roleConfig(member.role)
        const status = member.is_active ? t('Active') : t('Inactive')
        return (
          <li key={member.id} className={`flex items-center gap-3 px-4 py-1.5 hover:bg-gray-50 ${member.is_active ? '' : 'opacity-60'}`}>
            <span title={status} className={`w-2 h-2 rounded-full shrink-0 ${member.is_active ? 'bg-green-500' : 'bg-gray-300'}`}>
              <span className="sr-only">{status}</span>
            </span>
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1.5">
                <span className="text-sm font-medium text-gray-900 truncate">{member.name}</span>
                {member.user_id && <HasLogin />}
              </span>
              {/* On a phone the role goes under the name, which needs the width. */}
              <span className="block sm:hidden text-xs text-gray-500">{t(role.label)}</span>
            </span>
            <span className="hidden xl:block w-32 shrink-0 text-xs text-gray-500 truncate">{departmentName(member.department_id)}</span>
            <span className="hidden lg:block w-52 shrink-0 text-xs text-gray-500 truncate" title={member.email || undefined}>{member.email}</span>
            <span className="hidden md:block w-32 shrink-0 text-xs text-gray-500 truncate">{member.phone}</span>
            <span className="hidden sm:flex w-24 shrink-0">
              <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${role.color}`}>{t(role.label)}</span>
            </span>
            {/* Room for three buttons, so the columns line up with or without Activity. */}
            <span className={actions.onActivity ? 'sm:w-[5.75rem] shrink-0' : 'shrink-0'}>
              <RowActions member={member} {...actions} />
            </span>
          </li>
        )
      })}
    </ul>
  )
}
