'use client'

import { SUPPORTED_CURRENCIES, getCurrencySymbol } from '@/lib/currency'
import { useState, useEffect } from 'react'
import { ArrowRight, ArrowLeft, Building2, DollarSign, Package, Map as MapIcon, Bus, Ship, Plane, Drama, type LucideIcon } from 'lucide-react'
import { msg } from '@/lib/i18n/core'
import { showToast } from '@/app/contexts/ToastContext'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface BusinessStepProps {
  onNext: () => void
  onBack: () => void
  currentStep: number
  tenant: any
}

// Every currency the app supports (lib/currency) — four were offered, so a
// Moroccan or Jordanian company started in EUR with no way out.
const CURRENCIES = SUPPORTED_CURRENCIES.map(c => ({
  value: c,
  label: `${c} (${getCurrencySymbol(c)})`,
}))

const LANGUAGES = [
  { value: 'en', label: 'English', note: null },
  { value: 'es', label: 'Español', note: null },
  { value: 'fr', label: 'Français', note: msg('coming soon') },
]

const SERVICES: Array<{ value: string; label: string; icon: LucideIcon }> = [
  { value: 'tours', label: msg('Multi-Day Tours'), icon: MapIcon },
  { value: 'day-trips', label: msg('Day Trips'), icon: Bus },
  { value: 'packages', label: msg('Travel Packages'), icon: Package },
  { value: 'cruises', label: msg('Cruises'), icon: Ship },
  { value: 'transfers', label: msg('Airport Transfers'), icon: Plane },
  { value: 'experiences', label: msg('Activities & Experiences'), icon: Drama }
]

export default function BusinessStep({ onNext, onBack, currentStep, tenant }: BusinessStepProps) {
  const { t } = useI18n()
  const [currency, setCurrency] = useState(tenant?.default_currency || 'EUR')
  const [locale, setLocale] = useState(tenant?.locale || 'en')
  const [services, setServices] = useState<string[]>(
    tenant?.services_offered || ['tours', 'day-trips', 'packages']
  )
  const [phone, setPhone] = useState(tenant?.company_phone || '')
  const [website, setWebsite] = useState(tenant?.company_website || '')
  const [saving, setSaving] = useState(false)

  const toggleService = (service: string) => {
    if (services.includes(service)) {
      setServices(services.filter(s => s !== service))
    } else {
      setServices([...services, service])
    }
  }

  const handleSave = async () => {
    if (services.length === 0) {
      showToast('error', t('Please select at least one service'))
      return
    }

    setSaving(true)

    try {
      const response = await fetch('/api/onboarding/business', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          default_currency: currency,
          locale,
          services_offered: services,
          company_phone: phone,
          company_website: website,
          // The step to resume on: the next one, not this one again.
          current_step: currentStep + 1
        })
      })

      if (response.ok) {
        showToast('success', t('Business settings saved!'))
        onNext()
      } else {
        showToast('error', t('Failed to save settings'))
      }
    } catch (error) {
      console.error('Error saving business config:', error)
      showToast('error', t('An error occurred'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white rounded-2xl shadow-xl p-8">
        {/* Title */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-6 h-6 text-blue-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {t('Tell us about your business')}
          </h2>
          <p className="text-gray-600">
            {t('This helps us customize your experience')}
          </p>
        </div>

        <div className="space-y-6">
          {/* Currency */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              {t('Default Currency')}
            </label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {CURRENCIES.map((curr) => (
                <button
                  key={curr.value}
                  onClick={() => setCurrency(curr.value)}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    currency === curr.value
                      ? 'border-[#2d3b2d] bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="font-medium text-sm text-gray-900">
                    {curr.label}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Language */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              {t('Preferred Language')}
            </label>
            <div className="grid grid-cols-3 gap-3">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.value}
                  onClick={() => setLocale(lang.value)}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    locale === lang.value
                      ? 'border-[#2d3b2d] bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="font-medium text-sm text-gray-900">{lang.label}</div>
                  {lang.note && (
                    <div className="text-xs text-gray-500 mt-0.5">{t(lang.note)}</div>
                  )}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {t('The language your team’s screens start in; each person can change their own in Settings. French is not ready yet: choosing it saves your preference, and your team’s screens switch when it launches.')}
            </p>
          </div>

          {/* Services */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              {t('What services do you offer? (Select all that apply)')}
            </label>
            <div className="grid md:grid-cols-2 gap-3">
              {SERVICES.map((service) => (
                <button
                  key={service.value}
                  onClick={() => toggleService(service.value)}
                  className={`p-4 rounded-lg border-2 transition-all text-left ${
                    services.includes(service.value)
                      ? 'border-[#2d3b2d] bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <service.icon className="w-5 h-5 text-primary-600" />
                    <div className="font-medium text-gray-900">
                      {t(service.label)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Contact Information */}
          <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-gray-200">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('Company Phone (Optional)')}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#2d3b2d] focus:border-transparent"
                placeholder="+20 123 456 7890"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('Website (Optional)')}
              </label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#2d3b2d] focus:border-transparent"
                placeholder={t('https://yourcompany.com')}
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200">
          <button
            onClick={onBack}
            className="px-6 py-2 text-gray-600 hover:text-gray-900 font-medium flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('Back')}
          </button>

          <button
            onClick={handleSave}
            disabled={saving || services.length === 0}
            className="bg-[#2d3b2d] text-white py-2 px-6 rounded-lg hover:bg-[#3d4b3d] disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center gap-2 transition-colors"
          >
            {saving ? t('Saving...') : t('Continue')}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
