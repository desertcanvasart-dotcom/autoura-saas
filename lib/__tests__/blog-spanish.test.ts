// The blog in Spanish: a post may be written in Spanish, the page around a
// Spanish post speaks Spanish, and the Spanish blog lives at /es/blog.

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { BLOG_LANGUAGES } from '@/lib/blog/posts-shared'
import { validatePostInput } from '@/lib/blog/posts'
import { BLOG_LOCALES, blogLink, blogWords } from '@/lib/blog/words'
import { fmtPostDate } from '@/components/blog/BlogChrome'

const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8')

describe('blog in Spanish', () => {
  it('a post can be saved as Spanish, and the database allows what the app allows', () => {
    expect(BLOG_LANGUAGES).toContain('es')
    const sql = read('supabase/migrations/572_blog_posts_in_spanish.sql')
    for (const language of BLOG_LANGUAGES) expect(sql, language).toContain(`'${language}'`)
    const checked = validatePostInput({ title: 'Hola', slug: 'hola', language: 'es', body_html: '<p>Hola</p>' })
    expect(checked.ok && checked.post.language).toBe('es')
    for (const language of BLOG_LANGUAGES) expect(BLOG_LOCALES[language], language).toBeTruthy()
    expect(read('app/super-admin/blog/[id]/page.tsx')).toContain('<option value="es">Español</option>')
  })

  it('every word of the frame has its Spanish', () => {
    const en = blogWords('en')
    const es = blogWords('es')
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      if (key === 'title' || key === 'otherBlog') continue
      const [a, b] = [en[key], es[key]].map(v => (typeof v === 'function' ? v(4) : v))
      expect(b, key).toBeTruthy()
      expect(b, key).not.toBe(a)
    }
    expect(es.minutes(4)).toBe('4 min de lectura')
    expect(blogWords('ja').minutes(4)).toBe('4分で読めます')
    expect(blogWords('ja').allPosts).toBe(en.allPosts)
  })

  it('a Spanish post links to the Spanish website, and its date reads in Spanish', () => {
    expect(blogLink('/blog', 'es')).toBe('/es/blog')
    expect(blogLink('/pricing', 'es')).toBe('/es/pricing')
    expect(blogLink('/blog', 'ja')).toBe('/blog')
    expect(blogLink('/blog', undefined)).toBe('/blog')
    expect(fmtPostDate('2027-01-02T00:00:00Z', 'es')).toBe('2 de enero de 2027')
    expect(fmtPostDate('2027-01-02T00:00:00Z', 'en')).toBe('2 January 2027')
  })

  it('the Spanish blog page shows Spanish posts only', () => {
    const page = read('app/(public)/es/blog/page.tsx')
    expect(page).toContain('<BlogIndex site="es" language="es" />')
    expect(page).toContain("language: 'es'")
  })

  it('a Spanish page says it is Spanish: the /es pages, and a post in its own language', () => {
    const layout = read('app/(public)/es/layout.tsx')
    expect(layout).toContain('lang="es"')
    expect(layout).toContain("document.documentElement.lang='es'")
    expect(read('app/(public)/blog/[slug]/page.tsx')).toContain('lang={post.language} data-page-language={post.language}')
    expect(read('components/i18n/LanguageProvider.tsx')).toContain("querySelector('[data-page-language]')")
  })
})
