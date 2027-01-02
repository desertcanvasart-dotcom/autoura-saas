// The public product blog: published posts, newest first, in every language
// or one (?lang=en|ja). The Spanish and French blogs are their own pages, /es/blog and /fr/blog.

import type { Metadata } from 'next'
import BlogIndex from '@/components/blog/BlogIndex'
import { blogWords } from '@/lib/blog/words'
import { buildPageMetadata } from '@/lib/seo/site'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ lang?: string }> }): Promise<Metadata> {
  const { lang } = await searchParams
  return buildPageMetadata({
    title: 'Blog',
    description: blogWords('en').description,
    // ?lang= filters the same posts; the unfiltered list is the canonical page.
    path: '/blog',
    noindex: lang !== undefined,
  })
}

export default async function BlogIndexPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams
  return <BlogIndex language={lang === 'en' || lang === 'ja' ? lang : undefined} />
}
