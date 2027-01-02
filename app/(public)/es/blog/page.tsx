// The blog in Spanish: the posts written in Spanish, in a Spanish frame.

import BlogIndex from '@/components/blog/BlogIndex'
import { blogWords } from '@/lib/blog/words'
import { buildPageMetadata } from '@/lib/seo/site'

export const dynamic = 'force-dynamic'

export const metadata = buildPageMetadata({
  title: 'Blog',
  description: blogWords('es').description,
  path: '/blog',
  language: 'es',
})

export default function SpanishBlogPage() {
  return <BlogIndex site="es" language="es" />
}
