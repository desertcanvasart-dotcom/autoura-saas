// Header and footer for the public blog pages, in the landing page's style,
// in the language of the page (lib/blog/words). A super admin also sees a way
// into the editor (adminHref).

import Link from 'next/link'
import { PenSquare } from 'lucide-react'
import CookieSettingsLink from '@/components/CookieSettingsLink'
import { BLOG_LOCALES, blogLink, blogWords } from '@/lib/blog/words'

export function BlogHeader({ adminHref, adminLabel, language }: { adminHref?: string | null; adminLabel?: string; language?: string }) {
  const t = blogWords(language)
  const to = (path: string) => blogLink(path, language)
  return (
    <header className="sticky top-0 z-40 bg-[#F5F3EF]/95 backdrop-blur-sm border-b border-[#E8E5DF]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href={to('/')} className="flex items-center gap-2 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/get-autoura-logo.png" alt="Autoura" className="h-8 w-auto max-w-none object-contain" />
          <span className="hidden sm:inline text-[17px] font-medium text-gray-400">{t.title}</span>
        </Link>
        <nav className="flex items-center gap-4 sm:gap-6 text-sm font-medium text-[#555]">
          <Link href={to('/blog')} className="hover:text-[#111710]">{t.allPosts}</Link>
          <Link href={to('/docs')} className="hidden sm:inline hover:text-[#111710]">{t.docs}</Link>
          {adminHref && (
            <Link href={adminHref} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#647C47]/30 text-[#647C47] hover:bg-[#647C47]/5" data-testid="blog-admin-link">
              <PenSquare className="w-4 h-4" /> {adminLabel ?? t.managePosts}
            </Link>
          )}
          <Link href={to('/pricing')} className="hidden sm:inline hover:text-[#111710]">{t.pricing}</Link>
          <Link href={to('/contact')}
            className="hidden md:inline px-4 py-2 bg-[#647C47] text-white font-semibold rounded-[9px] hover:bg-[#4f6339]">
            {t.applyShort}
          </Link>
        </nav>
      </div>
    </header>
  )
}

export function BlogFooter({ language }: { language?: string }) {
  const t = blogWords(language)
  const to = (path: string) => blogLink(path, language)
  return (
    <footer className="border-t border-[#E8E5DF] mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-stone-500">
        <p>© {new Date().getFullYear()} {t.footerLine}</p>
        <nav className="flex flex-wrap justify-center gap-5">
          <Link href={to('/')} className="hover:text-stone-700">{t.home}</Link>
          <Link href={to('/blog')} className="hover:text-stone-700">{t.title}</Link>
          <Link href={to('/pricing')} className="hover:text-stone-700">{t.pricing}</Link>
          <Link href={to('/docs')} className="hover:text-stone-700">{t.docs}</Link>
          <Link href="/privacy" className="hover:text-stone-700">{t.privacy}</Link>
          <CookieSettingsLink className="hover:text-stone-700" label={t.cookies} />
          <Link href="/terms" className="hover:text-stone-700">{t.terms}</Link>
          <Link href={to('/contact')} className="hover:text-stone-700">{t.contact}</Link>
          <Link href="/supplier-login" className="hover:text-stone-700">{t.supplierSignIn}</Link>
        </nav>
      </div>
    </footer>
  )
}

export const fmtPostDate = (iso: string | null, language: string) =>
  iso
    ? new Date(iso).toLocaleDateString((BLOG_LOCALES[language] ?? BLOG_LOCALES.en).date, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
    : ''
