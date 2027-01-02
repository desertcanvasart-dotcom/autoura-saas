import { DocsHub } from '@/app/(public)/docs/hub'
import { docsIndexDescription } from '@/app/(public)/docs/seo'
import { buildPageMetadata } from '@/lib/seo/site'
import { docWord } from '@/lib/site/docs'

export const metadata = buildPageMetadata({ title: docWord('Documentation', 'fr'), description: docsIndexDescription('fr'), path: '/docs', language: 'fr' })

export default function FrenchDocsIndex() {
  return <DocsHub language="fr" />
}
