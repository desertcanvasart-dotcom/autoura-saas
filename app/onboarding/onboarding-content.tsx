'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { msg } from '@/lib/i18n/core'
import { Check } from 'lucide-react'
import WelcomeStep from './steps/WelcomeStep'
import BusinessStep from './steps/BusinessStep'
import VocabularyStep from './steps/VocabularyStep'
import BrandingStep from './steps/BrandingStep'
import TeamSetupStep from './steps/TeamSetupStep'
import QuickTourStep from './steps/QuickTourStep'
import CompleteStep from './steps/CompleteStep'
import { useI18n } from '@/components/i18n/LanguageProvider'

// The Catalog step died with the global catalog (migration 331): every
// company enters or CSV-imports its own rates.
const STEPS = [
  { id: 0, name: msg('Welcome'), component: WelcomeStep },
  { id: 1, name: msg('Business'), component: BusinessStep },
  // The agency's own words — cities it sells, its tiers, its supplier types
  // (migration 334/336). Egypt's defaults are pre-filled; editing is optional.
  { id: 2, name: msg('Your words'), component: VocabularyStep },
  { id: 3, name: msg('Branding'), component: BrandingStep },
  { id: 4, name: msg('Team'), component: TeamSetupStep },
  { id: 5, name: msg('Tour'), component: QuickTourStep },
  { id: 6, name: msg('Complete'), component: CompleteStep },
]

export default function OnboardingContent() {
  const { t } = useI18n()
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { tenant, tenantMember, loading: tenantLoading } = useTenant()
  const [finishError, setFinishError] = useState<string | null>(null)
  const [currentStep, setCurrentStep] = useState(0)
  const [loading, setLoading] = useState(true)
  const [checkingStatus, setCheckingStatus] = useState(true)

  // Check if onboarding is already completed
  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (!user || authLoading || tenantLoading) return
      // Setting up the company is for its owner and admins.
      if (tenantMember && !['owner', 'admin'].includes(String(tenantMember.role))) {
        window.location.assign('/dashboard') // full load: no public-page analytics in the app
        return
      }

      try {
        const response = await fetch('/api/onboarding/status')
        if (response.ok) {
          const result = await response.json()
          if (result.success && result.data.onboarding_completed) {
            // Redirect to dashboard if onboarding already completed
            window.location.assign('/dashboard') // full load: no public-page analytics in the app
            return
          }
          // Resume from last step if incomplete
          if (result.data.onboarding_step > 0) {
            // Clamp: the flow has changed length before (a Catalog step was
            // retired; a Your-words step was added 2026-09-06) — a saved index
            // must never point past the end.
            setCurrentStep(Math.min(result.data.onboarding_step, STEPS.length - 1))
          }
        }
      } catch (error) {
        console.error('Error checking onboarding status:', error)
      } finally {
        setCheckingStatus(false)
        setLoading(false)
      }
    }

    checkOnboardingStatus()
  }, [user, authLoading, tenantLoading, tenantMember, router])

  // Authentication check
  useEffect(() => {
    if (!authLoading && !user) {

      router.push('/login')
    } else if (user) {

    }
  }, [user, authLoading, router])

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1)
    }
  }

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSkip = () => {
    // Skip to completion
    setCurrentStep(STEPS.length - 1)
  }

  const handleComplete = async () => {
    try {
      const response = await fetch('/api/onboarding/complete', {
        method: 'POST'
      })

      if (response.ok) {
        // Redirect to dashboard
        window.location.assign('/dashboard') // full load: no public-page analytics in the app
      } else {
        // It failed silently before: the button simply did nothing.
        const json = await response.json().catch(() => ({}))
        setFinishError(json.error || msg('Setup could not be finished. Please try again.'))
      }
    } catch (error) {
      console.error('Error completing onboarding:', error)
      setFinishError(msg('Setup could not be finished. Check your connection and try again.'))
    }
  }

  if (authLoading || tenantLoading || checkingStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#2d3b2d] mx-auto mb-4"></div>
          <p className="text-gray-600">{t('Loading...')}</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  const CurrentStepComponent = STEPS[currentStep].component

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white">
      {/* Progress Bar */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            {STEPS.map((step, index) => (
              <div key={step.id} className="flex items-center flex-1">
                <div className="flex items-center">
                  <div
                    className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                      index < currentStep
                        ? 'bg-green-500 text-white'
                        : index === currentStep
                        ? 'bg-[#2d3b2d] text-white'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {index < currentStep ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      index + 1
                    )}
                  </div>
                  <span
                    className={`ml-2 text-sm font-medium hidden sm:inline ${
                      index === currentStep
                        ? 'text-gray-900'
                        : 'text-gray-500'
                    }`}
                  >
                    {t(step.name, undefined, 'setup')}
                  </span>
                </div>
                {index < STEPS.length - 1 && (
                  <div
                    className={`flex-1 h-0.5 mx-1 sm:mx-3 ${
                      index < currentStep ? 'bg-green-500' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 py-12">
        {finishError && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{t(finishError)}</div>
        )}
        <CurrentStepComponent
          onNext={handleNext}
          onBack={handleBack}
          onSkip={handleSkip}
          onComplete={handleComplete}
          currentStep={currentStep}
          tenant={tenant}
        />
      </div>
    </div>
  )
}
