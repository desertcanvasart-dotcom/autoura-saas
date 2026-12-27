'use client'

import { useState, useEffect } from 'react'
import BlockedNumbersCard from '@/components/whatsapp/BlockedNumbersCard'
import { TECH_PROVIDER, TECH_PROVIDER_MEANS } from '@/lib/meta-tech-provider'
import ConnectWhatsAppCard from '@/components/whatsapp/ConnectWhatsAppCard'
import FollowUpTemplatesCard from '@/components/whatsapp/FollowUpTemplatesCard'
import MetaTemplatesCard from '@/components/whatsapp/MetaTemplatesCard'
import { MessageCircle, Send, Check, AlertCircle, Settings, Phone, Zap, Bot, Sparkles, Loader2, CheckCircle2, XCircle } from 'lucide-react'

// The card at the top (ConnectWhatsAppCard) shows only in companies the
// Autoura team switched on, so the text covers both.
const GET_A_NUMBER =
  'Press Connect WhatsApp at the top of this page to connect your own number. If you do not see it, ask Autoura support.'

// /api/whatsapp/status — the page read /api/whatsapp/test, which only
// answers POST, so it always showed "Configuration Incomplete".
interface ConfigStatus {
  configured: boolean
  provider: 'twilio' | 'meta'
  has_credentials: boolean
  has_number: boolean
  /** The number this company's customers see. */
  whatsapp_number: string
  /** Its own number (set by the Autoura team), or the shared platform one. */
  own_number?: boolean
}

interface AISettings {
  enabled: boolean
  apiKeyConfigured: boolean
  globalEnabled: boolean
  toolsEnabled: boolean
  model: string
  canEnable: boolean
  availableTools: string[]
}

export default function WhatsAppSettingsPage() {
  const [config, setConfig] = useState<ConfigStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [testPhone, setTestPhone] = useState('')
  const [testLoading, setTestLoading] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

  // AI Settings
  const [aiSettings, setAiSettings] = useState<AISettings | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiToggling, setAiToggling] = useState(false)
  const [aiMessage, setAiMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    loadConfig()
    loadAiSettings()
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

  const loadAiSettings = async () => {
    try {
      setAiLoading(true)
      const response = await fetch('/api/settings/whatsapp-ai')
      const data = await response.json()
      if (data.success) {
        setAiSettings(data.settings)
      }
    } catch (error) {
      console.error('Failed to load AI settings:', error)
    } finally {
      setAiLoading(false)
    }
  }

  const handleToggleAI = async () => {
    if (!aiSettings) return

    try {
      setAiToggling(true)
      setAiMessage(null)

      const response = await fetch('/api/settings/whatsapp-ai', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !aiSettings.enabled })
      })

      const data = await response.json()

      if (data.success) {
        setAiSettings(prev => prev ? { ...prev, enabled: !prev.enabled } : null)
        setAiMessage({ type: 'success', text: data.message })
      } else {
        setAiMessage({ type: 'error', text: data.error })
      }
    } catch (error: any) {
      setAiMessage({ type: 'error', text: error.message || 'Failed to update settings' })
    } finally {
      setAiToggling(false)
    }
  }

  const handleTestConnection = async () => {
    if (!testPhone) {
      setTestResult({ success: false, message: 'Please enter a phone number' })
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
          ? data.warning || 'Test message sent — check your WhatsApp.'
          : data.error || 'Failed to send test message',
      })

    } catch (error: any) {
      setTestResult({ success: false, message: error.message })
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
                <span>Fully Configured</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3 h-3" />
                <span>Configuration Incomplete</span>
              </>
            )}
          </div>
          <p className="mt-2 text-xs text-gray-600">Autoura is a {TECH_PROVIDER}. {TECH_PROVIDER_MEANS}</p>
        </div>

        <ConnectWhatsAppCard onConnected={loadConfig} />

        {/* Configuration Status */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Settings className="w-4 h-4 text-gray-500" />
            <h2 className="text-sm font-semibold text-gray-900">Configuration Status</h2>
          </div>

          <div className="space-y-0">
            {([
              ['Provider', config?.provider === 'meta' ? 'Meta Cloud API' : 'Twilio', null],
              ['Credentials', config?.has_credentials ? 'Set' : 'Missing', config?.has_credentials ? 'ok' : 'bad'],
              [
                'Your WhatsApp number',
                config?.whatsapp_number
                  ? `${config.whatsapp_number} ${config.own_number ? '(your own)' : '(shared platform number)'}`
                  : 'Not set',
                config?.whatsapp_number ? null : 'bad',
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

          {config && !config.own_number && config.provider !== 'meta' && (
            <p className="mt-3 text-[11px] text-gray-500">
              You send from the shared platform number. Someone writing to it for the first time cannot be matched to
              your company. {GET_A_NUMBER}
            </p>
          )}

          {!config?.configured && (
            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <div className="text-xs text-amber-800">
                  <p className="font-medium mb-1">WhatsApp is not set up yet</p>
                  <p>{GET_A_NUMBER}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Test Connection */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Phone className="w-4 h-4 text-gray-500" />
            <h2 className="text-sm font-semibold text-gray-900">Test Connection</h2>
          </div>

          <p className="text-xs text-gray-600 mb-4">
            Send a test message to verify your WhatsApp integration is working correctly.
          </p>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                Your Phone Number
              </label>
              <input
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="+201234567890"
                className="w-full h-9 px-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
              />
              <p className="text-[11px] text-gray-500 mt-1.5">
                Include country code (e.g., +20 for Egypt, +1 for USA)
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
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Test Message</span>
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
                      <p className="font-medium">Success!</p>
                      <p className="mt-0.5">{testResult.message}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                    <div className="text-xs text-red-800">
                      <p className="font-medium">Error</p>
                      <p className="mt-0.5">{testResult.message}</p>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* AI Auto-Reply Settings */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Bot className="w-4 h-4 text-primary-600" />
            <h2 className="text-sm font-semibold text-gray-900">AI Auto-Reply</h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium bg-primary-100 text-primary-700 rounded-full">
              <Sparkles className="w-3 h-3" />
              Powered by Claude
            </span>
          </div>

          <p className="text-xs text-gray-600 mb-4">
            When enabled, incoming WhatsApp messages will receive intelligent auto-replies powered by AI.
            The AI understands context from customer bookings, quotes, and conversation history.
          </p>

          {aiLoading ? (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading AI settings...
            </div>
          ) : aiSettings ? (
            <div className="space-y-4">
              {/* Toggle */}
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className={`
                    w-8 h-8 rounded-lg flex items-center justify-center
                    ${aiSettings.enabled ? 'bg-primary-100' : 'bg-gray-100'}
                  `}>
                    <Bot className={`w-4 h-4 ${aiSettings.enabled ? 'text-primary-600' : 'text-gray-400'}`} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {aiSettings.enabled ? 'AI Auto-Reply Enabled' : 'AI Auto-Reply Disabled'}
                    </p>
                    <p className="text-xs text-gray-500">
                      {aiSettings.enabled
                        ? 'Incoming messages will receive automated AI responses'
                        : 'Messages will wait for manual replies'
                      }
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleToggleAI}
                  disabled={aiToggling || !aiSettings.canEnable}
                  title={aiSettings.enabled ? 'Disable AI auto-reply' : 'Enable AI auto-reply'}
                  aria-label={aiSettings.enabled ? 'Disable AI auto-reply' : 'Enable AI auto-reply'}
                  className={`
                    relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                    ${aiSettings.enabled ? 'bg-primary-600' : 'bg-gray-200'}
                    ${(aiToggling || !aiSettings.canEnable) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                  `}
                >
                  <span
                    className={`
                      inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm
                      ${aiSettings.enabled ? 'translate-x-6' : 'translate-x-1'}
                    `}
                  />
                </button>
              </div>

              {/* Status Indicators */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2 text-xs">
                  {aiSettings.apiKeyConfigured ? (
                    <Check className="w-3.5 h-3.5 text-green-600" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                  )}
                  <span className="text-gray-600">
                    API Key: {aiSettings.apiKeyConfigured ? 'Configured' : 'Not configured'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {aiSettings.globalEnabled ? (
                    <Check className="w-3.5 h-3.5 text-green-600" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                  )}
                  <span className="text-gray-600">
                    Global: {aiSettings.globalEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>

              {/* Model Info */}
              <div className="text-xs text-gray-500">
                Model: <code className="bg-gray-100 px-1.5 py-0.5 rounded">{aiSettings.model}</code>
              </div>

              {/* Cannot Enable Warning */}
              {!aiSettings.canEnable && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                    <div className="text-xs text-amber-800">
                      <p className="font-medium mb-1">Configuration Required</p>
                      <p>
                        To enable AI auto-reply, ensure these environment variables are set:
                      </p>
                      <ul className="mt-1.5 space-y-0.5 list-disc list-inside">
                        {!aiSettings.apiKeyConfigured && (
                          <li><code className="bg-amber-100 px-1 rounded text-[10px]">ANTHROPIC_API_KEY</code></li>
                        )}
                        {!aiSettings.globalEnabled && (
                          <li><code className="bg-amber-100 px-1 rounded text-[10px]">WHATSAPP_AI_ENABLED=true</code></li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Success/Error Message */}
              {aiMessage && (
                <div className={`
                  flex items-start gap-2 p-3 rounded-lg
                  ${aiMessage.type === 'success'
                    ? 'bg-green-50 border border-green-200'
                    : 'bg-red-50 border border-red-200'
                  }
                `}>
                  {aiMessage.type === 'success' ? (
                    <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                  )}
                  <p className={`text-xs ${aiMessage.type === 'success' ? 'text-green-800' : 'text-red-800'}`}>
                    {aiMessage.text}
                  </p>
                </div>
              )}

              {/* Features List */}
              {aiSettings.enabled && (
                <div className="space-y-3">
                  <div className="p-3 bg-primary-50 border border-primary-200 rounded-lg">
                    <p className="text-xs font-medium text-primary-800 mb-2">AI will automatically:</p>
                    <ul className="text-xs text-primary-700 space-y-1">
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3 h-3" />
                        Answer customer inquiries about their bookings
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3 h-3" />
                        Provide tour information and availability
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3 h-3" />
                        Skip sensitive topics (complaints, refunds) for human handling
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3 h-3" />
                        Respond in the customer's language
                      </li>
                    </ul>
                  </div>

                  {/* Tool Actions (Phase 2) */}
                  {aiSettings.toolsEnabled && aiSettings.availableTools.length > 0 && (
                    <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Sparkles className="w-3.5 h-3.5 text-green-600" />
                        <p className="text-xs font-medium text-green-800">Advanced Actions Enabled:</p>
                      </div>
                      <ul className="text-xs text-green-700 space-y-1">
                        {aiSettings.availableTools.map((tool, index) => (
                          <li key={index} className="flex items-center gap-1.5">
                            <Check className="w-3 h-3" />
                            {tool}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {!aiSettings.toolsEnabled && (
                    <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                      <p className="text-xs text-gray-600">
                        <span className="font-medium">Advanced Actions:</span> Not enabled.
                        Set <code className="bg-gray-100 px-1 rounded">WHATSAPP_AI_TOOLS_ENABLED=true</code> to allow AI to take actions like creating trips, sending quotes, etc.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-gray-500">
              Unable to load AI settings. Please refresh the page.
            </div>
          )}
        </div>

        {/* Follow-up templates for after WhatsApp's 24-hour window (lib/whatsapp-templates.ts) */}
        <FollowUpTemplatesCard />

        {/* Templates in the company's Meta WhatsApp account: list + create (lib/whatsapp-template-new.ts) */}
        <MetaTemplatesCard />

        {/* Blocked numbers (migration 465) */}
        <BlockedNumbersCard />

        {/* Quick Start Guide */}
        <div className="bg-primary-600 rounded-lg shadow-sm p-5 text-white">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-4 h-4" />
            <h2 className="text-sm font-semibold">Quick Start Guide</h2>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-[10px] font-bold">1</span>
              </div>
              <div>
                <p className="text-xs font-medium">{config?.own_number ? 'Your number is ready' : 'Get your own number'}</p>
                <p className="text-white/70 text-[11px] mt-0.5">{config?.own_number ? 'Clients write to your company’s own number, and hear back from it.' : GET_A_NUMBER}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-[10px] font-bold">2</span>
              </div>
              <div>
                <p className="text-xs font-medium">Test the Connection</p>
                <p className="text-white/70 text-[11px] mt-0.5">Send yourself a test message using the form above</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-[10px] font-bold">3</span>
              </div>
              <div>
                <p className="text-xs font-medium">Start Sending Messages</p>
                <p className="text-white/70 text-[11px] mt-0.5">Use the "Send via WhatsApp" buttons throughout the app</p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}