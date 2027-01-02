// The blog's list of published posts, newest first. /blog shows every
// language, or one (?lang=); /es/blog and /fr/blog are the Spanish and French
// blogs: their own posts in a frame in that language. Rendered on the server for search engines; the table is read
// with the service role (lib/blog/posts.ts), never from the browser.

import Link from 'next/link'
import { listPublishedPosts, type BlogLanguage } from '@/lib/blog/posts'
import { currentUser, isBlogAdmin } from '@/lib/blog/admin'
import { BlogHeader, BlogFooter, fmtPostDate } from '@/components/blog/BlogChrome'
import JsonLd from '@/components/seo/JsonLd'
import { coverAlt } from '@/lib/blog/seo'
import { blogLink, blogWords } from '@/lib/blog/words'
import { absoluteUrl, breadcrumbs, ORG_ID } from '@/lib/seo/site'

/** The language choices on /blog. Spanish and French are their own pages, in their language. */
const LANGS: { value: BlogLanguage | null; label: string; href: string }[] = [
  { value: null, label: 'All', href: '/blog' },
  { value: 'en', label: 'English', href: '/blog?lang=en' },
  { value: 'ja', label: '日本語', href: '/blog?lang=ja' },
  { value: 'es', label: 'Español', href: '/es/blog' },
  { value: 'fr', label: 'Français', href: '/fr/blog' },
]

/** `site` is the language of the page; `language` the posts to show (all when left out). */
export default async function BlogIndex({ site, language }: { site?: 'es' | 'fr'; language?: BlogLanguage }) {
  const t = blogWords(site)
  const own = blogLink('/blog', site)
  const [posts, user] = await Promise.all([listPublishedPosts({ language }), currentUser()])
  const admin = isBlogAdmin(user?.email)
  const [lead, ...rest] = posts

  return (
    <div className="min-h-screen bg-[#F5F3EF]">
      <JsonLd data={[
        {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: t.blogName,
          description: t.description,
          url: absoluteUrl(own),
          ...(site ? { inLanguage: site } : {}),
          publisher: { '@id': ORG_ID },
          blogPost: posts.slice(0, 20).map(p => ({
            '@type': 'BlogPosting',
            headline: p.title,
            url: absoluteUrl(`/blog/${p.slug}`),
            inLanguage: p.language,
            ...(p.published_at ? { datePublished: p.published_at } : {}),
          })),
        },
        breadcrumbs([{ name: t.title, path: own }]),
      ]} />
      <BlogHeader adminHref={admin ? '/super-admin/blog' : null} language={site} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6">
        <section className="pt-14 pb-8">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#111710]">{t.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-gray-600">{t.intro}</p>
          <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label={t.languageTabs}>
            {LANGS.map(l => {
              const active = site ? l.value === site : (l.value ?? undefined) === language
              return (
                <Link key={l.label} href={l.href} role="tab" aria-selected={active}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border ${active ? 'bg-[#647C47] text-white border-[#647C47]' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                  {l.value ? l.label : t.all}
                </Link>
              )
            })}
          </div>
        </section>

        {!lead ? (
          <div className="py-20 text-center text-gray-500" data-testid="blog-empty">
            <p>{t.empty}</p>
            {t.otherBlog && <Link href="/blog" className="mt-3 inline-block font-semibold text-[#647C47] hover:underline">{t.otherBlog}</Link>}
          </div>
        ) : (
          <>
            <Link href={`/blog/${lead.slug}`} className="group grid md:grid-cols-2 gap-8 items-center py-6" data-testid="blog-lead">
              {lead.cover_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={lead.cover_image_url} alt={coverAlt(lead)} className="w-full aspect-[16/9] object-cover rounded-2xl bg-gray-100" />
              ) : (
                <div className="w-full aspect-[16/9] rounded-2xl bg-gradient-to-br from-[#647C47]/15 to-[#647C47]/5" />
              )}
              <div lang={lead.language}>
                <PostMeta date={lead.published_at} language={lead.language} tags={lead.tags} />
                <h2 className="mt-2 text-3xl font-bold leading-tight text-[#111710] group-hover:text-[#647C47]">{lead.title}</h2>
                {lead.excerpt && <p className="mt-3 text-gray-600 text-lg leading-relaxed">{lead.excerpt}</p>}
                <span className="mt-4 inline-block text-sm font-semibold text-[#647C47]">{t.readPost}</span>
              </div>
            </Link>

            {rest.length > 0 && (
              <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map(p => (
                  <Link key={p.id} href={`/blog/${p.slug}`} className="group" lang={p.language}>
                    {p.cover_image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.cover_image_url} alt={coverAlt(p)} loading="lazy" className="w-full aspect-[16/9] object-cover rounded-xl bg-gray-100" />
                    ) : (
                      <div className="w-full aspect-[16/9] rounded-xl bg-gradient-to-br from-[#647C47]/15 to-[#647C47]/5" />
                    )}
                    <div className="mt-4"><PostMeta date={p.published_at} language={p.language} tags={p.tags} /></div>
                    <h2 className="mt-1.5 text-xl font-semibold leading-snug text-[#111710] group-hover:text-[#647C47]">{p.title}</h2>
                    {p.excerpt && <p className="mt-2 text-gray-600 line-clamp-3">{p.excerpt}</p>}
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <BlogFooter language={site} />
    </div>
  )
}

function PostMeta({ date, language, tags }: { date: string | null; language: string; tags: string[] }) {
  return (
    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
      {date && <time dateTime={date}>{fmtPostDate(date, language)}</time>}
      {tags[0] && <span className="text-[#647C47]"> · {tags[0]}</span>}
    </p>
  )
}

