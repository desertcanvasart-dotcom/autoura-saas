import PricingPage from '@/app/(public)/pricing/page'
import JsonLd from '@/components/seo/JsonLd'
import { PRICING_FAQ } from '@/lib/marketing/pricing-faq'
import { PRICING_TIERS, TRIAL_DAYS } from '@/lib/pricing-config'
import common from '@/lib/site/fr/common.json'
import words from '@/lib/site/fr/pricing.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// The pricing page in French: the same page and the same numbers
// (lib/pricing-config.ts), handed its French list.
const list: Record<string, string> = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'Tarifs',
  description:
    `Abonnements Autoura pour tour-opérateurs et agences de voyages, à partir de ${PRICING_TIERS.solo.monthlyPrice} $ par mois. Ils diffèrent par le volume, pas par les fonctionnalités. Essai gratuit de ${TRIAL_DAYS} jours, sans carte.`,
  path: '/pricing',
  language: 'fr',
})

// The questions as the page shows them, in French.
const faqPage = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  inLanguage: 'fr',
  mainEntity: PRICING_FAQ.map(item => ({
    '@type': 'Question',
    name: list[item.q] ?? item.q,
    acceptedAnswer: { '@type': 'Answer', text: list[item.a] ?? item.a },
  })),
}

export default function FrenchPricing() {
  return (
    <SitePage language="fr" list={list} path="/pricing">
      <JsonLd data={[faqPage, breadcrumbs([{ name: 'Tarifs', path: '/fr/pricing' }])]} />
      <PricingPage />
    </SitePage>
  )
}
