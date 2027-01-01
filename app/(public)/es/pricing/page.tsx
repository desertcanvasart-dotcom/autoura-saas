import PricingPage from '@/app/(public)/pricing/page'
import JsonLd from '@/components/seo/JsonLd'
import { PRICING_FAQ } from '@/lib/marketing/pricing-faq'
import { PRICING_TIERS, TRIAL_DAYS } from '@/lib/pricing-config'
import common from '@/lib/site/es/common.json'
import words from '@/lib/site/es/pricing.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// The pricing page in Spanish: the same page and the same numbers
// (lib/pricing-config.ts), handed its Spanish list.
const list: Record<string, string> = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'Precios',
  description: `Planes de Autoura para turoperadores y agencias de viajes, desde ${PRICING_TIERS.solo.monthlyPrice} $ al mes. Los planes se distinguen por el volumen, no por las funciones. Prueba gratuita de ${TRIAL_DAYS} días, sin tarjeta.`,
  path: '/pricing',
  language: 'es',
})

// The questions as the page shows them, in Spanish.
const faqPage = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  inLanguage: 'es',
  mainEntity: PRICING_FAQ.map(item => ({
    '@type': 'Question',
    name: list[item.q] ?? item.q,
    acceptedAnswer: { '@type': 'Answer', text: list[item.a] ?? item.a },
  })),
}

export default function SpanishPricing() {
  return (
    <SitePage language="es" list={list} path="/pricing">
      <JsonLd data={[faqPage, breadcrumbs([{ name: 'Precios', path: '/es/pricing' }])]} />
      <PricingPage />
    </SitePage>
  )
}
