// The blog in Spanish and French: a post may be written in the language, the
// page around it speaks it, and the language has its own blog (/es/blog, /fr/blog).

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { BLOG_LANGUAGES } from '@/lib/blog/posts-shared'
import { validatePostInput } from '@/lib/blog/posts'
import { BLOG_LOCALES, blogLink, blogWords } from '@/lib/blog/words'
import { fmtPostDate } from '@/components/blog/BlogChrome'

const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8')

const LANGUAGES = [
  { code: 'es', name: 'Español', minutes: '4 min de lectura', date: '2 de enero de 2027', same: ['title'] },
  { code: 'fr', name: 'Français', minutes: '4 min de lecture', date: '2 janvier 2027', same: ['title', 'contact'] },
] as const

describe.each(LANGUAGES)('blog in $name', ({ code, name, minutes, date, same }) => {
  it('a post can be saved in the language', () => {
    expect(BLOG_LANGUAGES).toContain(code)
    const checked = validatePostInput({ title: 'Hola', slug: 'hola', language: code, body_html: '<p>Hola</p>' })
    expect(checked.ok && checked.post.language).toBe(code)
    expect(read('app/super-admin/blog/[id]/page.tsx')).toContain(`<option value="${code}">${name}</option>`)
  })

  it('every word of the frame is translated', () => {
    const en = blogWords('en')
    const own = blogWords(code)
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      if (key === 'otherBlog') continue
      const [a, b] = [en[key], own[key]].map(v => (typeof v === 'function' ? v(4) : v))
      expect(b, key).toBeTruthy()
      if (!(same as readonly string[]).includes(key)) expect(b, key).not.toBe(a)
    }
    expect(own.otherBlog).toBeTruthy()
    expect(own.minutes(4)).toBe(minutes)
  })

  it('a post links to the website in its language, and its date reads in it', () => {
    expect(blogLink('/blog', code)).toBe(`/${code}/blog`)
    expect(blogLink('/pricing', code)).toBe(`/${code}/pricing`)
    expect(fmtPostDate('2027-01-02T00:00:00Z', code)).toBe(date)
  })

  it('its blog page shows its own posts only', () => {
    const page = read(`app/(public)/${code}/blog/page.tsx`)
    expect(page).toContain(`<BlogIndex site="${code}" language="${code}" />`)
    expect(page).toContain(`language: '${code}'`)
    expect(page).toContain(`blogWords('${code}')`)
  })

  it('a page says which language it is in', () => {
    const layout = read(`app/(public)/${code}/layout.tsx`)
    expect(layout).toContain(`lang="${code}"`)
    expect(layout).toContain(`document.documentElement.lang='${code}'`)
  })
})

describe('blog languages', () => {
  it('the database allows what the app allows', () => {
    const sql = read('supabase/migrations/573_blog_posts_in_french.sql')
    for (const language of BLOG_LANGUAGES) {
      expect(sql, language).toContain(`'${language}'`)
      expect(BLOG_LOCALES[language], language).toBeTruthy()
    }
  })

  it('English and Japanese posts keep the English website around them', () => {
    expect(blogWords('ja').minutes(4)).toBe('4分で読めます')
    expect(blogWords('ja').allPosts).toBe(blogWords('en').allPosts)
    expect(blogLink('/blog', 'ja')).toBe('/blog')
    expect(blogLink('/blog', undefined)).toBe('/blog')
    expect(fmtPostDate('2027-01-02T00:00:00Z', 'en')).toBe('2 January 2027')
  })

  it('a post says its own language', () => {
    expect(read('app/(public)/blog/[slug]/page.tsx')).toContain('lang={post.language} data-page-language={post.language}')
    expect(read('components/i18n/LanguageProvider.tsx')).toContain("querySelector('[data-page-language]')")
  })
})
