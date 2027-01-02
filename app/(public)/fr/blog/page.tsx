// The blog in French: the posts written in French, in a French frame.

import BlogIndex from '@/components/blog/BlogIndex'
import { blogWords } from '@/lib/blog/words'
import { buildPageMetadata } from '@/lib/seo/site'

export const dynamic = 'force-dynamic'

export const metadata = buildPageMetadata({
  title: 'Blog',
  description: blogWords('fr').description,
  path: '/blog',
  language: 'fr',
})

export default function FrenchBlogPage() {
  return <BlogIndex site="fr" language="fr" />
}
