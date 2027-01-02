'use client'

// "Cookie settings": withdrawing analytics consent must be as easy as giving
// it (GDPR). Clears the stored choice and reloads, so any tags already loaded
// are gone and the banner (components/MarketingAnalytics) asks again.
const CONSENT_KEY = 'autoura-analytics-consent'

/** `label` is the link's words where the page is not in English. */
export default function CookieSettingsLink({ className, label }: { className?: string; label?: string }) {
  const reset = () => {
    try {
      localStorage.removeItem(CONSENT_KEY)
    } catch {
      // Storage blocked: nothing was stored to clear.
    }
    window.location.reload()
  }
  return (
    <button type="button" onClick={reset} className={className}>
      {label ?? 'Cookie settings'}
    </button>
  )
}
