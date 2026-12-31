'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/app/supabase'
import { Eye, EyeOff, Loader2, CheckCircle, XCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

export default function ResetPasswordPage() {
  const { t } = useI18n()
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [hasSession, setHasSession] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    const checkSession = async () => {
      // Extract recovery token from URL hash (Supabase sends #access_token=...&type=recovery)
      const hashParams = new URLSearchParams(window.location.hash.substring(1))
      const accessToken = hashParams.get('access_token')
      const refreshToken = hashParams.get('refresh_token')
      const type = hashParams.get('type')

      // The other two shapes a reset link can take (Supabase PKCE):
      //   ?token_hash=…&type=recovery — works on any device or browser (the
      //     email template sends this: docs/OPERATIONS.md, "Auth emails");
      //   ?code=… — only exchangeable in the browser that asked for the reset.
      const query = new URLSearchParams(window.location.search)
      const tokenHash = query.get('token_hash')
      const code = query.get('code')
      if (tokenHash && query.get('type') === 'recovery') {
        const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
        if (otpError) setError(msg('This reset link has expired or was already used. Please request a new one.'))
        setHasSession(!otpError)
        setSessionChecked(true)
        return
      }
      if (code) {
        // The browser client may already have exchanged it on load.
        const { data: { session: existing } } = await supabase.auth.getSession()
        if (!existing) {
          const { error: codeError } = await supabase.auth.exchangeCodeForSession(code)
          if (codeError) {
            setError(msg('This reset link has to be opened in the same browser you requested it from, or it has expired. Request a new link here and open it on this device.'))
            setHasSession(false)
            setSessionChecked(true)
            return
          }
        }
        setHasSession(true)
        setSessionChecked(true)
        return
      }

      if (accessToken && type === 'recovery') {
        // Set the session using the recovery token
        const { data, error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken || '',
        })

        if (sessionError) {
          setError(msg('Invalid or expired reset link. Please request a new one.'))
          setHasSession(false)
        } else if (data.session) {
          setHasSession(true)
        }
      } else {
        // Fallback: check if there's already a valid session
        const { data: { session } } = await supabase.auth.getSession()
        setHasSession(!!session)
      }

      setSessionChecked(true)
    }
    checkSession()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError(msg('Password must be at least 8 characters'))
      return
    }

    if (password !== confirmPassword) {
      setError(msg('Passwords do not match'))
      return
    }

    setLoading(true)

    try {
      const { error } = await supabase.auth.updateUser({
        password: password
      })

      if (error) {
        throw error
      }

      setSuccess(true)
      
      // Redirect to login after 2 seconds
      setTimeout(() => {
        router.push('/login')
      }, 2000)
    } catch (err: any) {
      setError(err.message || msg('Failed to reset password'))
    } finally {
      setLoading(false)
    }
  }

  // Loading state
  if (!sessionChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-10 h-10 text-primary-500 animate-spin" />
      </div>
    )
  }

  // No valid session
  if (!hasSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-xl font-semibold text-gray-900 mb-2">{t('Invalid or Expired Link')}</h1>
          <p className="text-gray-600 mb-6">
            {t(error || 'This password reset link is invalid or has expired. Please request a new one.')}
          </p>
          <Link
            href="/forgot-password"
            className="inline-flex items-center justify-center px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-[#4f6339] transition-colors"
          >
            {t('Request New Link')}
          </Link>
        </div>
      </div>
    )
  }

  // Success state
  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h1 className="text-xl font-semibold text-gray-900 mb-2">{t('Password Reset!')}</h1>
          <p className="text-gray-600 mb-4">
            {t('Your password has been successfully reset.')}
          </p>
          <p className="text-sm text-gray-500">{t('Redirecting to login...')}</p>
        </div>
      </div>
    )
  }

  // Form state
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">{t('Reset Password')}</h1>
          <p className="text-gray-600 mt-2">{t('Enter your new password')}</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-lg p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
              {t(error)}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('New Password')}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 pr-10 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder={t('Enter new password')}
                required
                minLength={8}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">{t('Must be at least 8 characters')}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('Confirm Password')}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder={t('Confirm new password')}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-primary-500 text-white font-medium rounded-lg hover:bg-[#4f6339] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {t('Resetting...')}
              </>
            ) : (
              t('Reset Password')
            )}
          </button>
        </form>
      </div>
    </div>
  )
}