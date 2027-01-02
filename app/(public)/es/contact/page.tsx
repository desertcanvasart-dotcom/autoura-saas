import ContactPage from '@/app/(public)/contact/page'
import JsonLd from '@/components/seo/JsonLd'
import common from '@/lib/site/es/common.json'
import words from '@/lib/site/es/contact.json'
import { breadcrumbs, buildPageMetadata } from '@/lib/seo/site'
import { SitePage } from '@/lib/site/words'

// This page in Spanish: the same page, handed its Spanish list.
const list = { ...common, ...words }

export const metadata = buildPageMetadata({
  title: 'Contacto y solicitud del piloto',
  description:
    'Solicita el piloto asistido de Autoura o pregunta por los planes, la puesta en marcha y tus hojas de tarifas. Envíanos un mensaje: solemos responder en menos de 24 horas.',
  path: '/contact',
  language: 'es',
})

export default function SpanishContactPage() {
  return (
    <SitePage language="es" list={list} path="/contact">
      <JsonLd data={breadcrumbs([{ name: 'Contacto y solicitud del piloto', path: '/es/contact' }])} />
      <ContactPage />
    </SitePage>
  )
}
