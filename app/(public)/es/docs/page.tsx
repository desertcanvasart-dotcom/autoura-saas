import { DocsHub } from '@/app/(public)/docs/hub'
import { docsIndexDescription } from '@/app/(public)/docs/seo'
import { buildPageMetadata } from '@/lib/seo/site'
import { docWord } from '@/lib/site/docs'

export const metadata = buildPageMetadata({ title: docWord('Documentation', 'es'), description: docsIndexDescription('es'), path: '/docs', language: 'es' })

export default function SpanishDocsIndex() {
  return <DocsHub language="es" />
}
