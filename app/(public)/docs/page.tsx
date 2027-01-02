import { DocsHub } from './hub'
import { DOCS_INDEX_DESCRIPTION } from './seo'
import { buildPageMetadata } from '@/lib/seo/site'

export const metadata = buildPageMetadata({ title: 'Documentation', description: DOCS_INDEX_DESCRIPTION, path: '/docs' })

export default function DocsIndex() {
  return <DocsHub />
}
