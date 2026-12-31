'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useRole } from '@/hooks/useRole'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { teamRefusal } from '@/components/team/team-refusal'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import {
  Users,
  UserPlus,
  Mail,
  Shield,
  CheckCircle,
  XCircle,
  Clock,
  Send,
  Loader2,
  AlertCircle,
  X,
  RefreshCw,
  Trash2,
  User as UserIcon,
  Crown,
  ShieldCheck,
  UserCog,
  Eye,
} from 'lucide-react'

interface TeamMember {
  id: string
  full_name: string
  email: string
  role: string
  phone?: string
  is_active: boolean
  // Enriched by /api/profiles from auth.users.last_sign_in_at
  last_login_at?: string | null
  // Written by the presence heartbeat (POST /api/profiles/heartbeat)
  last_seen_at?: string | null
  created_at: string
}

interface Invitation {
  id: string
  email: string
  role: string
  expires_at: string
  accepted_at: string | null
  created_at: string
  inviter?: {
    full_name: string
    email: string
  }
}

const ROLE_OPTIONS = [
  { value: 'admin', label: msg('Administrator'), desc: msg('Full access to everything') },
  { value: 'manager', label: msg('Manager'), desc: msg('Manage clients, tasks, and reports') },
  { value: 'member', label: msg('Member'), desc: msg('Work on assigned tasks and clients') },
  { value: 'viewer', label: msg('Viewer'), desc: msg('Read-only access') }
]

const ROLE_COLORS: Record<string, string> = {
  owner: 'bg-amber-100 text-amber-800',
  admin: 'bg-primary-100 text-primary-700',
  manager: 'bg-blue-100 text-blue-700',
  member: 'bg-green-100 text-green-700',
  viewer: 'bg-gray-100 text-gray-600'
}

export default function UserManagementPage() {
  const router = useRouter()
  const { isAdmin, canManageTeam } = useRole()
  const { user } = useAuth()
  const i18n = useI18n()
  const { t, language, date } = i18n
  const why = (error: unknown, otherwise: string) => (typeof error === 'string' && error ? teamRefusal(i18n, error) : t(otherwise))
  const DAY = { month: 'short', day: 'numeric' } as const
  const TIME = { hour: 'numeric', minute: '2-digit' } as const
  const day = (iso: string) => (language === 'en' ? new Date(iso).toLocaleDateString('en-US', { ...DAY, year: 'numeric' }) : date(iso, { ...DAY, year: 'numeric' }))
  const moment = (iso: string, withYear: boolean) => {
    const parts = withYear ? { ...DAY, year: 'numeric' as const } : DAY
    return language === 'en'
      ? `${new Date(iso).toLocaleDateString('en-US', parts)} ${new Date(iso).toLocaleTimeString('en-US', TIME)}`
      : date(iso, { ...parts, ...TIME })
  }
  const { tenant, tenantMember } = useTenant()
  const dialog = useConfirmDialog()
  // You invite roles below your own: an admin invites managers and down,
  // only the owner invites admins (the API refused the rest; the form offered them).
  const myRank = ({ owner: 4, admin: 3, manager: 2, member: 1, viewer: 0 } as Record<string, number>)[tenantMember?.role || ''] ?? 0
  const rankOf = (r: string) => ({ admin: 3, manager: 2, member: 1, viewer: 0 } as Record<string, number>)[r] ?? 0
  const invitableRoles = ROLE_OPTIONS.filter(r => rankOf(r.value) < myRank)

  const [activeTab, setActiveTab] = useState<'users' | 'invitations'>('users')
  const [members, setMembers] = useState<TeamMember[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [invitationsError, setInvitationsError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')

  // Invite modal state
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteForm, setInviteForm] = useState({ email: '', role: 'member' })
  const [inviting, setInviting] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null)

  // Fetch data
  useEffect(() => {
    fetchMembers()
    fetchInvitations()
  }, [])

  const fetchMembers = async () => {
    try {
      const response = await fetch('/api/profiles')
      if (response.ok) {
        const data = await response.json()
        setMembers(data.data || data.profiles || [])
      }
    } catch (error) {
      console.error('Error fetching members:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchInvitations = async () => {
    try {
      const response = await fetch('/api/invitations')
      const data = await response.json().catch(() => ({}))
      if (response.ok && data.success) {
        setInvitations(data.data || [])
        setInvitationsError(null)
        return
      }
      // A failed load must not read as "there are none". This route 500'd on
      // every call for a long time (a PostgREST embed with no foreign key
      // behind it) and the empty state hid it completely: the list showed no
      // invitations while a re-invite was refused as a duplicate.
      setInvitationsError(data.error || msg('Could not load invitations. Please refresh.'))
    } catch (error) {
      console.error('Error fetching invitations:', error)
      setInvitationsError(msg('Could not load invitations. Please refresh.'))
    }
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setInviteError(null)
    setInviteSuccess(null)
    setInviting(true)

    try {
      const response = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inviteForm.email,
          role: inviteForm.role,
          tenant_id: tenant?.id,
          invited_by: user?.id
        })
      })

      const data = await response.json()

      if (data.success && data.emailSent === false) {
        // The invitation exists but the email did not go: say so, and give
        // the link to send by hand (it said "Invitation sent" regardless).
        setInviteError(t('The invitation was created but the email could not be sent. Send {email} this link yourself: {link}', { email: inviteForm.email, link: data.inviteUrl }))
        fetchInvitations()
      } else if (data.success) {
        setInviteSuccess(t('Invitation sent to {email}', { email: inviteForm.email }))
        setInviteForm({ email: '', role: 'member' })
        fetchInvitations()
        setTimeout(() => {
          setShowInviteModal(false)
          setInviteSuccess(null)
        }, 2000)
      } else {
        setInviteError(why(data.error, msg('Failed to send invitation')))
      }
    } catch (error) {
      setInviteError(t('Failed to send invitation'))
    } finally {
      setInviting(false)
    }
  }

  const cancelInvitation = async (id: string) => {
    if (!(await dialog.confirm({ message: t('Cancel this invitation?'), variant: 'danger', confirmText: t('Delete') }))) return

    try {
      const response = await fetch(`/api/invitations?id=${id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        fetchInvitations()
      } else {
        const data = await response.json().catch(() => ({}))
        await dialog.alert(t('Invitation not cancelled'), why(data.error, msg('The invitation could not be cancelled.')), 'warning')
      }
    } catch (error) {
      console.error('Error cancelling invitation:', error)
    }
  }

  const resendInvitation = async (invitation: Invitation) => {
    try {
      // One request that refreshes the same invitation: deleting it first
      // and re-creating it lost it whenever the create was refused.
      const response = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: invitation.email, role: invitation.role, resend: true })
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) {
        await dialog.alert(t('Invitation not resent'), why(data.error, msg('The invitation could not be resent.')), 'warning')
      } else if (data.emailSent === false) {
        await dialog.alert(t('Email not sent'), t('The link was renewed but the email could not be sent. Send this link yourself: {link}', { link: data.inviteUrl }), 'warning')
      } else {
        await dialog.alert(t('Invitation resent'), t('A fresh link was sent to {email}.', { email: invitation.email }), 'info')
      }

      fetchInvitations()
    } catch (error) {
      console.error('Error resending invitation:', error)
    }
  }

  const updateMemberRole = async (memberId: string, newRole: string) => {
    try {
      const response = await fetch(`/api/profiles/${memberId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole })
      })

      if (response.ok) {
        fetchMembers()
      } else {
        // A refused change (not an owner/admin, your own role, the owner role)
        // used to leave the dropdown on the new value and change nothing.
        const data = await response.json().catch(() => ({}))
        await dialog.alert(t('Role not changed'), why(data.error, msg('The role could not be changed.')), 'warning')
        fetchMembers()
      }
    } catch (error) {
      console.error('Error updating role:', error)
    }
  }

  // Remove from this company (DELETE /api/profiles/[id]). Deactivating kept
  // the person listed with no way to take them off.
  const removeMember = async (member: { id: string; full_name: string | null; email: string }) => {
    const who = member.full_name || member.email
    const ok = await dialog.confirm({
      title: t('Remove {name}?', { name: who }),
      message: t("{name} loses access to this company and leaves this list. Their email connection here is disconnected, seats they hold become vacant, and their open tasks become unassigned. What they did keeps their name, and their Autoura login still works for any other company. You can invite them again later.", { name: who }),
      confirmText: t('Remove'),
      cancelText: t('Cancel'),
      variant: 'danger',
    })
    if (!ok) return
    try {
      const response = await fetch(`/api/profiles/${member.id}`, { method: 'DELETE' })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) {
        await dialog.alert(t('Not removed'), why(data.error, msg('This person could not be removed.')), 'warning')
        return
      }
      fetchMembers()
    } catch (error) {
      console.error('Error removing member:', error)
      await dialog.alert(t('Not removed'), t('This person could not be removed.'), 'warning')
    }
  }

  const toggleMemberStatus = async (memberId: string, currentStatus: boolean) => {
    try {
      const response = await fetch(`/api/profiles/${memberId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !currentStatus })
      })

      if (response.ok) {
        fetchMembers()
      } else {
        const data = await response.json().catch(() => ({}))
        await dialog.alert(t('Status not changed'), why(data.error, msg('The user could not be updated.')), 'warning')
      }
    } catch (error) {
      console.error('Error updating status:', error)
    }
  }

  const filteredMembers = members.filter(m =>
    m.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.email?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const pendingInvitations = invitations.filter(i => !i.accepted_at && new Date(i.expires_at) > new Date())
  const expiredInvitations = invitations.filter(i => !i.accepted_at && new Date(i.expires_at) <= new Date())

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-primary-500 animate-spin" />
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      {/* Toolbar */}
      {canManageTeam && (
        <div className="flex items-center justify-end mb-6">
          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            {t('Invite User')}
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                <Users className="w-5 h-5 text-gray-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-gray-900">{members.length}</p>
                <p className="text-xs text-gray-500">{t('Total Users')}</p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-green-600">
                  {members.filter(m => m.is_active).length}
                </p>
                <p className="text-xs text-gray-500">{t('Active', undefined, 'partners')}</p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center">
                <Clock className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-amber-600">{pendingInvitations.length}</p>
                <p className="text-xs text-gray-500">{t('Pending Invites')}</p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
                <Shield className="w-5 h-5 text-primary-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold text-primary-600">
                  {members.filter(m => m.role === 'admin').length}
                </p>
                <p className="text-xs text-gray-500">{t('Admins')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'users'
                  ? 'border-primary-500 text-primary-500'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t('Users ({count})', { count: members.length })}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('invitations')}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'invitations'
                  ? 'border-primary-500 text-primary-500'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t('Invitations ({count})', { count: pendingInvitations.length })}
            </button>
          </nav>
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <input
            type="text"
            placeholder={activeTab === 'users' ? t('Search users...') : t('Search invitations...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-4 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div className="space-y-3">
            {filteredMembers.length === 0 ? (
              <div className="text-center py-12 bg-white border border-gray-200 rounded-lg">
                <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">{t('No users found')}</p>
              </div>
            ) : (
              filteredMembers.map(member => (
                <div key={member.id} className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-shadow">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        member.is_active ? 'bg-primary-500/10' : 'bg-gray-100'
                      }`}>
                        <span className="text-sm font-medium text-primary-500">
                          {member.full_name?.charAt(0) || member.email.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-medium text-gray-900">
                            {member.full_name || t('Unnamed')}
                          </h4>
                          {!member.is_active && (
                            <span className="px-1.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-500 rounded">
                              {t('Inactive')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">{member.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Role Badge/Selector */}
                      {/* The owner is not a choice in the list: shown as a
                          select it read "Administrator" (the first option). */}
                      {member.role === 'owner' ? (
                        <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded ${ROLE_COLORS.owner}`}>
                          <Crown className="w-3.5 h-3.5" /> {t('Owner')}
                        </span>
                      ) : isAdmin ? (
                        <select
                          value={member.role}
                          onChange={(e) => updateMemberRole(member.id, e.target.value)}
                          aria-label={t('Change user role')}
                          className={`px-2 py-1 text-xs font-medium rounded border-0 cursor-pointer ${ROLE_COLORS[member.role]}`}
                        >
                          {ROLE_OPTIONS.map(role => (
                            <option key={role.value} value={role.value}>{t(role.label)}</option>
                          ))}
                        </select>
                      ) : (
                        <span className={`px-2 py-1 text-xs font-medium rounded ${ROLE_COLORS[member.role]}`}>
                          {t(ROLE_OPTIONS.find(r => r.value === member.role)?.label || member.role)}
                        </span>
                      )}

                      {/* Actions */}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => toggleMemberStatus(member.id, member.is_active)}
                          className={`p-1.5 rounded transition-colors ${
                            member.is_active
                              ? 'text-gray-400 hover:text-red-600 hover:bg-red-50'
                              : 'text-gray-400 hover:text-green-600 hover:bg-green-50'
                          }`}
                          title={member.is_active ? t('Deactivate') : t('Activate')}
                        >
                          {member.is_active ? <XCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                        </button>
                      )}
                      {isAdmin && member.id !== user?.id && (
                        <button
                          type="button"
                          onClick={() => removeMember(member)}
                          className="p-1.5 rounded transition-colors text-gray-400 hover:text-red-600 hover:bg-red-50"
                          title={t('Remove from company')}
                          aria-label={t('Remove {name} from company', { name: member.full_name || member.email })}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Last login info */}
                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center gap-4 text-xs text-gray-400">
                    <span>
                      {t('Joined {day}', { day: day(member.created_at) })}
                    </span>
                    {member.last_login_at && (
                      <span>
                        {t('Last login: {when}', { when: moment(member.last_login_at, true) })}
                      </span>
                    )}
                    {member.last_seen_at && (
                      <span>
                        {t('Last seen: {when}', { when: moment(member.last_seen_at, false) })}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Invitations Tab */}
        {activeTab === 'invitations' && (
          <div className="space-y-6">
            {/* A load failure is shown, never rendered as an empty list --
                "No pending invitations" alongside a duplicate-invite refusal
                is the exact contradiction this page used to produce. */}
            {invitationsError && (
              <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                <p className="text-sm text-red-700">{t(invitationsError)}</p>
              </div>
            )}

            {/* Pending Invitations */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3">{t('Pending ({count})', { count: pendingInvitations.length })}</h3>
              {pendingInvitations.length === 0 ? (
                <div className="text-center py-8 bg-white border border-gray-200 rounded-lg">
                  <Mail className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">{t('No pending invitations')}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {pendingInvitations.map(invitation => (
                    <div key={invitation.id} className="bg-white border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                            <Clock className="w-5 h-5 text-amber-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{invitation.email}</p>
                            <p className="text-xs text-gray-500">
                              {t('Expires {day}', { day: day(invitation.expires_at) })}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-1 text-xs font-medium rounded ${ROLE_COLORS[invitation.role]}`}>
                            {t(ROLE_OPTIONS.find(r => r.value === invitation.role)?.label ?? invitation.role)}
                          </span>

                          <button
                            type="button"
                            onClick={() => resendInvitation(invitation)}
                            className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded transition-colors"
                            title={t('Resend invitation')}
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelInvitation(invitation.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title={t('Cancel invitation')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Expired Invitations */}
            {expiredInvitations.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-3">{t('Expired ({count})', { count: expiredInvitations.length })}</h3>
                <div className="space-y-2">
                  {expiredInvitations.map(invitation => (
                    <div key={invitation.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4 opacity-60">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                            <XCircle className="w-5 h-5 text-gray-400" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-600">{invitation.email}</p>
                            <p className="text-xs text-gray-400">
                              {t('Expired {day}', { day: day(invitation.expires_at) })}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => resendInvitation(invitation)}
                            className="px-3 py-1 text-xs font-medium text-primary-500 hover:bg-primary-500/10 rounded transition-colors"
                            title={t('Resend expired invitation')}
                          >
                            {t('Resend')}
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelInvitation(invitation.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title={t('Delete invitation')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Role Permissions reference (ported from the retired /settings/team page) */}
        <div className="mt-6 bg-gray-50 rounded-lg border border-gray-200 p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('Role Permissions')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              <Crown className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-gray-900">{t('Owner')}</p>
                <p className="text-xs text-gray-500">{t('Full access to all features')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-primary-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-gray-900">{t('Administrator')}</p>
                <p className="text-xs text-gray-500">{t('Full access to everything')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <UserCog className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-gray-900">{t('Manager')}</p>
                <p className="text-xs text-gray-500">{t('Manage clients, tasks, and reports')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <UserIcon className="w-5 h-5 text-primary-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-gray-900">{t('Member')}</p>
                <p className="text-xs text-gray-500">{t('Work on assigned tasks and clients')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Eye className="w-5 h-5 text-gray-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-gray-900">{t('Viewer')}</p>
                <p className="text-xs text-gray-500">{t('Read-only access')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Invite Modal */}
        {showInviteModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
              <div className="flex items-center justify-between p-5 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">{t('Invite User')}</h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowInviteModal(false)
                    setInviteError(null)
                    setInviteSuccess(null)
                  }}
                  className="p-1 text-gray-400 hover:text-gray-600 rounded"
                  title={t('Close modal')}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleInvite} className="p-5 space-y-4">
                {/* Email */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('Email Address')}</label>
                  <input
                    type="email"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                    placeholder={t('colleague@example.com')}
                    required
                  />
                </div>

                {/* Role */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('Role')}</label>
                  <div className="space-y-2">
                    {invitableRoles.map(role => (
                      <label
                        key={role.value}
                        className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                          inviteForm.role === role.value
                            ? 'border-primary-500 bg-primary-500/5'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="role"
                          value={role.value}
                          checked={inviteForm.role === role.value}
                          onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                          className="mt-0.5 text-primary-500 focus:ring-primary-500"
                        />
                        <div>
                          <p className="text-sm font-medium text-gray-900">{t(role.label)}</p>
                          <p className="text-xs text-gray-500">{t(role.desc)}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Error */}
                {inviteError && (
                  <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                    <p className="text-sm text-red-600">{inviteError}</p>
                  </div>
                )}

                {/* Success */}
                {inviteSuccess && (
                  <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                    <p className="text-sm text-green-600">{inviteSuccess}</p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    {t('Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={inviting || !!inviteSuccess}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
                  >
                    {inviting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {t('Sending...')}
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        {t('Send Invitation')}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
