'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import ResendConfirmation from '@/components/auth/ResendConfirmation'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

export default function LoginContent() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { signIn } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()

  // The middleware sends a deactivated account here after ending its session.
  // Without this the user landed on a blank login form with no reason given.
  const [notice, setNotice] = useState('')
  const [unconfirmed, setUnconfirmed] = useState(false)
  // The sign-in service's own words for a broken email link.
  const [linkProblem, setLinkProblem] = useState('')

  useEffect(() => {
    if (searchParams.get('error') === 'account_inactive') {
      setError(msg('Your account has been deactivated. Contact your administrator.'))
    }
    // Back from the confirmation link (signUp's emailRedirectTo).
    if (searchParams.get('confirmed') === '1') {
      setNotice(msg('Your email is confirmed. Sign in to get started.'))
    }
    // An expired or already-used link comes back as an error in the query or
    // the hash; it used to be dropped on the floor.
    const hash = typeof window !== 'undefined' ? new URLSearchParams(window.location.hash.slice(1)) : null
    const linkError = searchParams.get('error_description') || hash?.get('error_description')
    if (linkError) {
      setNotice('')
      setLinkProblem(linkError.replace(/\+/g, ' '))
    }
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLinkProblem('')
    setLoading(true)

    try {
      await signIn(email, password)
      // Redirect handled in AuthContext
    } catch (err: any) {
      const message = String(err?.message || '')
      if (/email not confirmed/i.test(message)) {
        setUnconfirmed(true)
        setError(msg('Please confirm your email first — open the link we sent you when you signed up.'))
      } else {
        setError(message || msg('Failed to sign in'))
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F4] flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#263A29] rounded-2xl mb-4">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L2 7L12 12L22 7L12 2Z" fill="white"/>
              <path d="M2 17L12 22L22 17" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 12L12 17L22 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{t('Welcome Back')}</h1>
          <p className="text-gray-600">{t('Sign in to your Autoura account')}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
          <form onSubmit={handleSubmit} className="space-y-6">
            {notice && !error && !linkProblem && (
              <div role="status" className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg">
                {t(notice)}
              </div>
            )}
            {(error || linkProblem) && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                {error ? t(error) : t('{problem}. If your link expired, sign in below or ask for a new one.', { problem: t(linkProblem) })}
                {unconfirmed && <ResendConfirmation email={email} className="mt-2" />}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('Email Address')}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#263A29] focus:border-transparent"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('Password')}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#263A29] focus:border-transparent"
                placeholder="••••••••"
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  className="w-4 h-4 text-[#263A29] border-gray-300 rounded focus:ring-[#263A29]"
                />
                <span className="ml-2 text-sm text-gray-600">{t('Remember me')}</span>
              </label>
              <Link href="/forgot-password" className="text-sm text-[#263A29] hover:text-[#1D2B20]">
                {t('Forgot password?')}
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#263A29] text-white py-3 rounded-lg hover:bg-[#1D2B20] disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
            >
              {loading ? t('Signing in...') : t('Sign In')}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              {t("Don't have an account?")}{' '}
              <Link href="/signup" className="text-[#263A29] hover:text-[#1D2B20] font-medium">
                {t('Sign up')}
              </Link>
            </p>
          </div>
        </div>

        <p className="text-center text-sm text-gray-500 mt-6">
          © {new Date().getFullYear()} Autoura by Online Era. {t('All rights reserved.')}
        </p>
      </div>
    </div>
  )
}
