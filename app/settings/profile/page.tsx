'use client'
import YourDataCard from '@/components/account/YourDataCard'
import LanguageSetting from '@/components/i18n/LanguageSetting'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { showToast } from '@/app/contexts/ToastContext'
import { createClient } from '@/app/supabase'
import { SaveBar, useUnsavedGuard } from '@/components/settings/SettingsUI'
import { 
  User, 
  Mail, 
  Phone, 
  Building2, 
  MapPin, 
  Lock,
  Camera
} from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'

// ============================================
// INTERFACES
// ============================================

interface UserProfile {
  name: string
  email: string
  phone: string
  company: string
  role: string
  avatar: string
}

// The fields the sticky save bar tracks — the three user_profiles stores.
const EDITABLE = ['name', 'phone', 'company'] as const
type Editable = Pick<UserProfile, (typeof EDITABLE)[number]>

interface PasswordData {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

// Shape of GET /api/activity's data payload (docs/ACTIVITY-SUMMARY-SPEC.md).
// Self-transparency view: the same numbers a manager sees for this user.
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

// 8h cap per day for the focused-time bars
const ACTIVITY_DAY_CAP_MINUTES = 8 * 60
const ACTIVITY_STRIP_DAYS = 7

// ============================================
// MAIN COMPONENT
// ============================================

export default function ProfilePage() {
  const { date } = useI18n()
  const { t } = useI18n()
  const { user, profile } = useAuth()
  // Membership role, not user_profiles.role — see lib/roles.ts.
  const { tenantMember } = useTenant()
  const role = tenantMember?.role || ''
  const roleName = role && t(role[0].toUpperCase() + role.slice(1))
  const supabase = createClient()
  const [activeTab, setActiveTab] = useState<'profile' | 'password'>('profile')
  const [loading, setLoading] = useState(false)
  const [profileData, setProfileData] = useState<UserProfile>({
    // Only fields with a home in user_profiles. address/city/country/website
    // were collected by the old form and silently discarded on save — the same
    // "reports success, stores nothing" lie the whole page had, in miniature.
    name: profile?.full_name || '',
    email: profile?.email || '',
    phone: profile?.phone || '',
    company: profile?.company_name || '',
    role: '', // display-only; rendered live from the membership below

    avatar: profile?.avatar_url || ''
  })

  // What the server holds for the editable fields; profileData is the draft.
  const [savedProfile, setSavedProfile] = useState<Editable>({
    name: profile?.full_name || '',
    phone: profile?.phone || '',
    company: profile?.company_name || '',
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const changes = useMemo(
    () => EDITABLE.filter(k => savedProfile[k] !== profileData[k]).length,
    [savedProfile, profileData],
  )
  useUnsavedGuard(changes > 0)

  const discardProfile = () => {
    setProfileData(prev => ({ ...prev, ...savedProfile }))
    setProfileError(null)
  }

  const [passwordData, setPasswordData] = useState<PasswordData>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })

  // Own activity summary (last 7 days). 403 feature_disabled — or any other
  // failure — means the card simply does not render.
  const [activity, setActivity] = useState<ActivitySummaryData | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch('/api/activity?range=7d')
        const result = await res.json()
        if (!cancelled && res.ok && result.success) {
          setActivity(result.data)
        }
      } catch {
        // fail-soft: no card
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const fmtDate = (iso?: string | null) => {
    if (!iso) return '—'
    const time = new Date(iso).getTime()
    return Number.isFinite(time)
      ? date(time)
      : '—'
  }
  const fmtDateTime = (iso?: string | null) => {
    if (!iso) return '—'
    const time = new Date(iso).getTime()
    return Number.isFinite(time)
      ? date(time, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '—'
  }

  const handleProfileChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setProfileData(prev => ({ ...prev, [name]: value }))
  }

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setPasswordData(prev => ({ ...prev, [name]: value }))
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!user?.id) {
      showToast('error', t('You need to be signed in to change your photo.'))
      return
    }

    // Show the picked image immediately, but the ACTUAL save is the upload —
    // the old code only read the file into local state and called it done, so
    // the avatar vanished on the next page load.
    const preview = URL.createObjectURL(file)
    setProfileData(prev => ({ ...prev, avatar: preview }))

    try {
      const form = new FormData()
      form.append('file', file)
      form.append('userId', user.id)
      const res = await fetch('/api/avatar/upload', { method: 'POST', body: form })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(t(data.error || 'Upload failed'))
      }
      setProfileData(prev => ({ ...prev, avatar: data.url }))
      showToast('success', t('Profile photo updated.'))
    } catch (err) {
      // Roll the preview back so the UI does not imply a save that failed.
      setProfileData(prev => ({ ...prev, avatar: profile?.avatar_url || '' }))
      showToast('error', err instanceof Error ? t(err.message) : t('Could not upload your photo.'))
    } finally {
      URL.revokeObjectURL(preview)
    }
  }

  const saveProfile = async () => {
    if (!profileData.name.trim()) {
      setProfileError(t('Full name is required.'))
      return
    }
    setSavingProfile(true)
    setProfileError(null)
    try {
      // Persists via the existing PUT /api/profile (RLS-scoped to the caller).
      // Only the three fields user_profiles actually stores are sent — email
      // is auth-managed and role is admin-managed, so both are read-only here.
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: profileData.name.trim(),
          phone: profileData.phone.trim() || null,
          company_name: profileData.company.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(t(data.error || 'Could not save your profile'))
      }
      const next = { name: profileData.name.trim(), phone: profileData.phone.trim(), company: profileData.company.trim() }
      setSavedProfile(next)
      setProfileData(prev => ({ ...prev, ...next }))
    } catch (err) {
      setProfileError(err instanceof Error ? t(err.message) : t('Could not save your profile.'))
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault()
    if (changes > 0) saveProfile()
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      showToast('error', t('New passwords do not match!'))
      return
    }
    if (passwordData.newPassword.length < 8) {
      showToast('error', t('Password must be at least 8 characters long!'))
      return
    }
    if (!profileData.email) {
      showToast('error', t('Your account email is missing — please reload and try again.'))
      return
    }
    setLoading(true)
    try {
      // Re-authenticate with the CURRENT password first. Supabase's
      // updateUser({ password }) trusts the existing session and would let
      // anyone at an unlocked screen change the password without knowing the
      // old one; verifying here restores that check.
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: profileData.email,
        password: passwordData.currentPassword,
      })
      if (reauthError) {
        showToast('error', t('Your current password is incorrect.'))
        return
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: passwordData.newPassword,
      })
      if (updateError) {
        throw new Error(updateError.message)
      }

      showToast('success', t('Password changed.'))
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (err) {
      showToast('error', err instanceof Error ? t(err.message) : t('Could not change your password.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      {/* Main Content */}
      <div>
        <div className="space-y-4">
          <LanguageSetting />

          {/* PROFILE CARD */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
            {/* Avatar Section */}
            <div className="bg-gray-50 border-b border-gray-200 p-5">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <div className="w-20 h-20 rounded-full bg-white border-2 border-gray-200 shadow-sm p-0.5">
                    {profileData.avatar ? (
                      <img src={profileData.avatar} alt={t('Profile')} className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <div className="w-full h-full rounded-full bg-gray-100 flex items-center justify-center">
                        <User className="w-10 h-10 text-gray-400" />
                      </div>
                    )}
                  </div>
                  <label 
                    htmlFor="avatar-upload"
                    className="absolute -bottom-1 -right-1 w-7 h-7 bg-white rounded-full flex items-center justify-center cursor-pointer shadow-md hover:bg-gray-50 transition-colors border border-gray-200"
                  >
                    <Camera className="w-3.5 h-3.5 text-primary-600" />
                    <input id="avatar-upload" type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                </div>
                
                <div>
                  <h2 className="text-base font-semibold text-gray-900">{profileData.name}</h2>
                  <p className="text-xs text-primary-600 font-medium capitalize">{roleName}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{profileData.company}</p>
                </div>
              </div>
            </div>

            {/* COMPACT TABS */}
            <div className="border-b border-gray-200">
              <div className="flex">
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium transition-all ${
                    activeTab === 'profile'
                      ? 'text-primary-600 border-b-2 border-primary-600'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  {t('Profile Information')}
                </button>
                <button
                  onClick={() => setActiveTab('password')}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium transition-all ${
                    activeTab === 'password'
                      ? 'text-primary-600 border-b-2 border-primary-600'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  {t('Change Password')}
                </button>
              </div>
            </div>

            {/* TAB CONTENT */}
            <div className="p-5">
              {activeTab === 'profile' && (
                <form onSubmit={handleSaveProfile}>
                  <div className="space-y-5">
                    {/* Personal Information */}
                    <div>
                      <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-1.5">
                        <User className="w-4 h-4 text-primary-600" />
                        {t('Personal Information')}
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">{t('Full Name *')}</label>
                          <input
                            type="text"
                            name="name"
                            value={profileData.name}
                            onChange={handleProfileChange}
                            required
                            className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md shadow-sm focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-1">
                            <Mail className="w-3.5 h-3.5" />
                            {t('Email Address *')}
                          </label>
                          <input
                            type="email"
                            name="email"
                            value={profileData.email}
                            readOnly
                            title={t('Your sign-in email is managed by your account and cannot be changed here.')}
                            className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md shadow-sm bg-gray-50 text-gray-500 outline-none cursor-not-allowed"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-1">
                            <Phone className="w-3.5 h-3.5" />
                            {t('Phone Number')}
                          </label>
                          <input
                            type="tel"
                            name="phone"
                            value={profileData.phone}
                            onChange={handleProfileChange}
                            className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md shadow-sm focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">{t('Role')}</label>
                          <input
                            type="text"
                            name="role"
                            value={roleName}
                            readOnly
                            title={t('Your role is set by an administrator.')}
                            className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md shadow-sm bg-gray-50 text-gray-500 outline-none cursor-not-allowed capitalize"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Company Information */}
                    <div className="pt-4 border-t border-gray-100">
                      <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-primary-600" />
                        {t('Company Information')}
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">{t('Company Name')}</label>
                          <input
                            type="text"
                            name="company"
                            value={profileData.company}
                            onChange={handleProfileChange}
                            className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md shadow-sm focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </form>
              )}

              {activeTab === 'password' && (
                <form onSubmit={handleChangePassword}>
                  <div className="space-y-4 max-w-md">
                    <div>
                      <h3 className="text-sm font-semibold text-gray-800 mb-2 flex items-center gap-1.5">
                        <Lock className="w-4 h-4 text-primary-600" />
                        {t('Change Password')}
                      </h3>
                      <p className="text-xs text-gray-500 mb-4">
                        {t('Password must be at least 8 characters long.')}
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">{t('Current Password *')}</label>
                      <input
                        type="password"
                        name="currentPassword"
                        value={passwordData.currentPassword}
                        onChange={handlePasswordChange}
                        required
                        className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md shadow-sm focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none"
                        placeholder={t('Enter current password')}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">{t('New Password *')}</label>
                      <input
                        type="password"
                        name="newPassword"
                        value={passwordData.newPassword}
                        onChange={handlePasswordChange}
                        required
                        minLength={8}
                        className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md shadow-sm focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none"
                        placeholder={t('Enter new password')}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">{t('Confirm New Password *')}</label>
                      <input
                        type="password"
                        name="confirmPassword"
                        value={passwordData.confirmPassword}
                        onChange={handlePasswordChange}
                        required
                        minLength={8}
                        className="w-full h-9 px-3 text-sm border border-gray-200 rounded-md shadow-sm focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none"
                        placeholder={t('Confirm new password')}
                      />
                    </div>
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={loading}
                        className="px-4 py-2 text-xs font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 transition-colors shadow-sm flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        {loading ? t('Changing...') : t('Change Password')}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* BOTTOM CARDS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Account Activity — real values only. This card previously showed
                a hardcoded "Jan 15 2024 / Today 10:30 AM / 247 bookings / 12
                tours" for every user; account created and last sign-in come
                from the auth session, and the fabricated counts were removed
                rather than shown as invented numbers. */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
              <h3 className="text-sm font-semibold text-gray-800 mb-3">{t('Account Activity')}</h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                  <span className="text-xs text-gray-500">{t('Account Created')}</span>
                  <span className="text-xs font-medium text-gray-700">{fmtDate(user?.created_at)}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-xs text-gray-500">{t('Last Sign-In')}</span>
                  <span className="text-xs font-medium text-gray-700">{fmtDateTime(user?.last_sign_in_at)}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
              <h3 className="text-sm font-semibold text-gray-800 mb-3">{t('Quick Actions')}</h3>
              <div className="space-y-2">
                <Link href="/clients/new" className="flex items-center gap-2.5 p-2 rounded-md hover:bg-gray-50 transition-colors group">
                  <div className="w-8 h-8 bg-blue-50 rounded-md flex items-center justify-center group-hover:bg-blue-100 border border-blue-100">
                    <User className="w-4 h-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-700">{t('Add New Client')}</p>
                    <p className="text-xs text-gray-400">{t('Create a new client profile')}</p>
                  </div>
                </Link>
                <Link href="/itineraries" className="flex items-center gap-2.5 p-2 rounded-md hover:bg-gray-50 transition-colors group">
                  <div className="w-8 h-8 bg-green-50 rounded-md flex items-center justify-center group-hover:bg-green-100 border border-green-100">
                    <MapPin className="w-4 h-4 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-700">{t('View Itineraries')}</p>
                    <p className="text-xs text-gray-400">{t('Manage tour schedules')}</p>
                  </div>
                </Link>
                <Link href="/resources" className="flex items-center gap-2.5 p-2 rounded-md hover:bg-gray-50 transition-colors group">
                  <div className="w-8 h-8 bg-primary-50 rounded-md flex items-center justify-center group-hover:bg-primary-100 border border-primary-100">
                    <Building2 className="w-4 h-4 text-primary-600" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-700">{t('Manage Resources')}</p>
                    <p className="text-xs text-gray-400">{t('Hotels, guides & more')}</p>
                  </div>
                </Link>
              </div>
            </div>
          </div>

          {/* YOUR ACTIVITY — the self-transparency view of Activity Summaries.
              Renders only when the tenant feature is on (a 403 feature_disabled
              from /api/activity means no card at all). */}
          {activity && (() => {
            const byDay = new Map(
              activity.presence.days.map(d => [d.day, d.active_minutes])
            )
            const cells = Array.from({ length: ACTIVITY_STRIP_DAYS }, (_, i) => {
              const day = new Date(Date.now() - (ACTIVITY_STRIP_DAYS - 1 - i) * 86400000)
                .toISOString()
                .slice(0, 10)
              return { day, minutes: byDay.get(day) ?? 0 }
            })
            const total = activity.presence.days.reduce(
              (sum, d) => sum + d.active_minutes,
              0
            )
            const tiles: Array<[string, number | null]> = [
              [t('Tasks completed'), activity.output.tasks_completed],
              [t('Itineraries touched'), activity.output.itineraries_touched],
              [t('Messages sent'), activity.output.messages_sent],
              [t('Quotes created'), activity.output.quotes_created],
              [t('Invoices issued'), activity.output.invoices_issued],
              [t('Copilot reviewed'), activity.output.copilot_reviewed],
              [t('Copilot sent'), activity.output.copilot_sent],
            ]
            return (
              <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-gray-800">{t('Your Activity')}</h3>
                  <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{t('Last 7 days')}</span>
                </div>

                <div className="space-y-2 mb-3">
                  <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                    <span className="text-xs text-gray-500">{t('Last Login')}</span>
                    <span className="text-xs font-medium text-gray-700">{fmtDateTime(activity.presence.last_login_at)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                    <span className="text-xs text-gray-500">{t('Last Seen')}</span>
                    <span className="text-xs font-medium text-gray-700">{fmtDateTime(activity.presence.last_seen_at)}</span>
                  </div>
                </div>

                <div className="mb-3">
                  <div className="flex items-end gap-1 h-12">
                    {cells.map(cell => (
                      <div
                        key={cell.day}
                        className="flex-1 flex flex-col justify-end h-full"
                        title={`${date(cell.day)}: ${cell.minutes}m`}
                      >
                        <div
                          className="w-full rounded-sm bg-primary-600"
                          style={{
                            height: `${Math.max(
                              cell.minutes > 0 ? 4 : 2,
                              Math.round(
                                (Math.min(cell.minutes, ACTIVITY_DAY_CAP_MINUTES) /
                                  ACTIVITY_DAY_CAP_MINUTES) *
                                  48
                              )
                            )}px`,
                            opacity: cell.minutes > 0 ? 1 : 0.15
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 mt-1.5">
                    {t('~{hours}h {minutes}m focused time', { hours: Math.floor(total / 60), minutes: total % 60 })}
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
                  {tiles.map(([label, value]) => (
                    <div key={label} className="bg-gray-50 border border-gray-200 rounded-md p-2">
                      <p className="text-xs text-gray-500">{label}</p>
                      <p className="text-sm font-semibold text-gray-900">{value === null ? '—' : value}</p>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-gray-400">
                  {t('Activity reflects work inside Autoura only. Phone calls, meetings, and off-app work are not captured.')}
                </p>
              </div>
            )
          })()}

          {/* Your own data: a copy, or deleting the account (privacy policy). */}
          {user?.email && <YourDataCard email={user.email} />}

          {/* The profile fields save with the one sticky bar; the photo and
              the password stay their own actions. */}
          <SaveBar changes={changes} saving={savingProfile} error={profileError} onDiscard={discardProfile} onSave={saveProfile} />

        </div>
      </div>
    </div>
  )
}
