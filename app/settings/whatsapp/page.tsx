'use client'

import { useState, useEffect } from 'react'
import BlockedNumbersCard from '@/components/whatsapp/BlockedNumbersCard'
import { TECH_PROVIDER_LINE, TECH_PROVIDER_MEANS } from '@/lib/meta-tech-provider'
import ConnectWhatsAppCard from '@/components/whatsapp/ConnectWhatsAppCard'
import TemplatesCard from '@/components/whatsapp/TemplatesCard'
import MetaTemplatesCard from '@/components/whatsapp/MetaTemplatesCard'
import WhatsAppUsageCard from '@/components/whatsapp/WhatsAppUsageCard'
import { MessageCircle, Send, Check, AlertCircle, Settings, Phone, Zap, CheckCircle2, XCircle } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

// The card at the top (ConnectWhatsAppCard) shows only in companies the
// Autoura team switched on, so the text covers both.
const GET_A_NUMBER = msg(
  'Press Connect WhatsApp at the top of this page to connect your own number. If you do not see it, ask Autoura support.')

// /api/whatsapp/status — the page read /api/whatsapp/test, which only
// answers POST, so it always showed "Configuration Incomplete".
interface ConfigStatus {
  configured: boolean
  /** No number to send from: never connected, or disconnected. */
  no_number?: boolean
  provider: 'twilio' | 'meta'
  has_credentials: boolean
  has_number: boolean
  /** The number this company's customers see. */
  whatsapp_number: string
  /** Its own number (set by the Autoura team), or the shared platform one. */
  own_number?: boolean
}

export default function WhatsAppSettingsPage() {
  const { t } = useI18n()
  const [config, setConfig] = useState<ConfigStatus | null>(null)
  const [loading, setLoading] = useState(true)
  // Up by one when a template was created, so the list above it reads again.
  const [created, setCreated] = useState(0)
  const [testPhone, setTestPhone] = useState('')
  const [testLoading, setTestLoading] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

  useEffect(() => {
    loadConfig()
  }, [])

  const loadConfig = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/whatsapp/status')
      const data = await response.json()
      setConfig(data)
    } catch (error) {
      console.error('Failed to load config:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleTestConnection = async () => {
    if (!testPhone) {
      setTestResult({ success: false, message: t('Please enter a phone number') })
      return
    }

    try {
      setTestLoading(true)
      setTestResult(null)

      const response = await fetch('/api/whatsapp/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // The route reads `phone`; `phoneNumber` was never read, so every
        // test answered "Phone number is required".
        body: JSON.stringify({ phone: testPhone })
      })

      const data = await response.json()
      setTestResult({
        success: !!data.success,
        message: data.success
          ? t(data.warning || 'Test message sent — check your WhatsApp.')
          : t(data.error || 'Failed to send test message'),
      })

    } catch (error: any) {
      setTestResult({ success: false, message: t(error.message) })
    } finally {
      setTestLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
        <div className="max-w-2xl">
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
            <div className="animate-pulse space-y-3">
              <div className="h-5 bg-gray-100 rounded w-1/3"></div>
              <div className="h-3 bg-gray-100 rounded w-2/3"></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      <div className="max-w-2xl space-y-4">
        
        {/* Toolbar */}
        <div>
          {/* Status Badge */}
          <div className={`
            inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium
            ${config?.configured 
              ? 'bg-green-50 text-green-700 border border-green-200' 
              : 'bg-amber-50 text-amber-700 border border-amber-200'
            }
          `}>
            {config?.configured ? (
              <>
                <Check className="w-3 h-3" />
                <span>{t('Fully Configured')}</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3 h-3" />
                <span>{config?.no_number ? t('No number connected') : t('Configuration Incomplete')}</span>
              </>
            )}
          </div>
          <p className="mt-2 text-xs text-gray-600">{t(TECH_PROVIDER_LINE)} {t(TECH_PROVIDER_MEANS)}</p>
        </div>

        <ConnectWhatsAppCard onConnected={loadConfig} />

        {/* Configuration Status */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Settings className="w-4 h-4 text-gray-500" />
            <h2 className="text-sm font-semibold text-gray-900">{t('Configuration Status')}</h2>
          </div>

          <div className="space-y-0">
            {([
              ...(config?.no_number ? [] : [
                [t('Provider'), config?.provider === 'meta' ? 'Meta Cloud API' : 'Twilio', null],
                [t('Credentials'), config?.has_credentials ? t('Set') : t('Missing'), config?.has_credentials ? 'ok' : 'bad'],
              ]),
              [
                t('Your WhatsApp number'),
                config?.whatsapp_number
                  ? `${config.whatsapp_number} ${config.own_number ? t('(your own)') : t('(shared platform number)')}`
                  : config?.no_number ? t('None') : t('Not set'),
                config?.whatsapp_number || config?.no_number ? null : 'bad',
              ],
            ] as Array<[string, string, 'ok' | 'bad' | null]>).map(([key, value, tone]) => (
              <div key={key} className="flex items-center justify-between py-2.5 border-b border-gray-100 last:border-0">
                <span className="text-xs text-gray-600 font-medium">{key}</span>
                <span className={`
                  inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded
                  ${tone === 'ok' ? 'bg-green-50 text-green-700' : ''}
                  ${tone === 'bad' ? 'bg-red-50 text-red-700' : ''}
                  ${tone === null ? 'text-gray-700' : ''}
                `}>
                  {tone === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />}
                  {tone === 'bad' && <XCircle className="w-3.5 h-3.5 text-red-600" />}
                  {value}
                </span>
              </div>
            ))}
          </div>

          {config && !config.own_number && !config.no_number && config.provider !== 'meta' && (
            <p className="mt-3 text-[11px] text-gray-500">
              {t('You send from the shared platform number. Someone writing to it for the first time cannot be matched to your company.')} {t(GET_A_NUMBER)}
            </p>
          )}

          {!config?.configured && (
            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <div className="text-xs text-amber-800">
                  <p className="font-medium mb-1">{config?.no_number ? t('Your company has no WhatsApp number') : t('WhatsApp is not set up yet')}</p>
                  <p>{config?.no_number && `${t('It cannot send WhatsApp messages now.')} `}{t(GET_A_NUMBER)}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Test Connection */}
        {!config?.no_number && <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Phone className="w-4 h-4 text-gray-500" />
            <h2 className="text-sm font-semibold text-gray-900">{t('Test Connection')}</h2>
          </div>

          <p className="text-xs text-gray-600 mb-4">
            {t('Send any message from your phone to your WhatsApp number first, then a test from here. WhatsApp delivers one only within 24 hours of your message.')}
          </p>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                {t('Your Phone Number')}
              </label>
              <input
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="+201234567890"
                className="w-full h-9 px-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
              />
              <p className="text-[11px] text-gray-500 mt-1.5">
                {t('Include country code (e.g., +20 for Egypt, +1 for USA)')}
              </p>
            </div>

            <button
              onClick={handleTestConnection}
              disabled={testLoading || !testPhone}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {testLoading ? (
                <>
                  <MessageCircle className="w-3.5 h-3.5 animate-pulse" />
                  <span>{t('Sending...')}</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>{t('Send Test Message')}</span>
                </>
              )}
            </button>

            {testResult && (
              <div className={`
                flex items-start gap-2 p-3 rounded-lg
                ${testResult.success 
                  ? 'bg-green-50 border border-green-200' 
                  : 'bg-red-50 border border-red-200'
                }
              `}>
                {testResult.success ? (
                  <>
                    <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <div className="text-xs text-green-800">
                      <p className="font-medium">{t('Success!')}</p>
                      <p className="mt-0.5">{testResult.message}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                    <div className="text-xs text-red-800">
                      <p className="font-medium">{t('Error')}</p>
                      <p className="mt-0.5">{testResult.message}</p>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>}

        {/* What goes after WhatsApp's 24-hour window, by purpose (lib/whatsapp-templates.ts) */}
        <TemplatesCard refreshKey={created} />

        {/* Templates in the company's Meta WhatsApp account: list + create (lib/whatsapp-template-new.ts) */}
        <MetaTemplatesCard onCreated={() => setCreated(n => n + 1)} />

        {/* What was sent, by month (migration 557) */}
        <WhatsAppUsageCard />

        {/* Blocked numbers (migration 465) */}
        <BlockedNumbersCard />

        {/* Quick Start Guide */}
        <div className="bg-primary-600 rounded-lg shadow-sm p-5 text-white">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-4 h-4" />
            <h2 className="text-sm font-semibold">{t('Quick Start Guide')}</h2>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-[10px] font-bold">1</span>
              </div>
              <div>
                <p className="text-xs font-medium">{config?.own_number ? t('Your number is ready') : t('Get your own number')}</p>
                <p className="text-white/70 text-[11px] mt-0.5">{config?.own_number ? t('Clients write to your company’s own number, and hear back from it.') : t(GET_A_NUMBER)}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-[10px] font-bold">2</span>
              </div>
              <div>
                <p className="text-xs font-medium">{t('Test the Connection')}</p>
                <p className="text-white/70 text-[11px] mt-0.5">{t('Write to your number from your phone, then send yourself a test with the form above')}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-[10px] font-bold">3</span>
              </div>
              <div>
                <p className="text-xs font-medium">{t('Start Sending Messages')}</p>
                <p className="text-white/70 text-[11px] mt-0.5">{t('Use the "Send via WhatsApp" buttons throughout the app')}</p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}