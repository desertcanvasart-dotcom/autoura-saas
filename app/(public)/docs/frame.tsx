'use client'

// The frame around every help page: the top bar and the sidebar. English
// pages use it as it is; a page in another language (/es/docs/…) hands it
// that language's labels from the server (lib/site/docs.ts).

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import {
  ArrowLeft,
  Menu,
  X,
  BookOpen,
} from 'lucide-react'
// One list, both renderers — the sidebar and the /docs index render the same
// app/(public)/docs/toc.ts. The sidebar used to carry its own flat NAV_ITEMS
// copy that had already drifted from the index (different order and grouping,
// and it had dropped the Integrations entry).
import { CATEGORIES } from './toc'

import { sitePath, siteEnglishPath, SITE_LANGUAGES, type SiteLanguage } from '@/lib/site/paths'

export interface DocFrameLabels {
  categories: Record<string, string>
  /** Sidebar label by the page's English address. */
  items: Record<string, string>
  frame: Record<string, string>
}

export function DocsFrame({
  children,
  language = 'en',
  labels,
}: {
  children: React.ReactNode
  language?: SiteLanguage
  labels?: DocFrameLabels
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const pathname = usePathname()
  const word = (english: string) => labels?.frame[english] ?? english
  const to = (path: string) => sitePath(path, language)
  // This page in the other languages: its own copy where there is one.
  const english = siteEnglishPath(pathname)
  const others = (Object.keys(SITE_LANGUAGES) as SiteLanguage[])
    .filter(l => l !== language)
    .map(l => ({ language: l, name: SITE_LANGUAGES[l].name, href: sitePath(english, l) }))
    .filter(o => o.language === 'en' || o.href !== english)

  const isHub = english === '/docs'

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-4">
              {!isHub && (
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="lg:hidden p-2 -ml-2 text-gray-500 hover:text-gray-700"
                  aria-label={word('Toggle sidebar')}
                >
                  {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              )}
              <Link href={to('/')} className="flex items-center gap-2">
                <Image
                  src="/get-autoura-logo.png"
                  alt="Autoura"
                  width={560}
                  height={219}
                  className="h-9 w-auto max-w-none"
                />
              </Link>
            </div>
            <div className="flex items-center gap-4">
              {others.map(o => (
                <a key={o.language} href={o.href} lang={o.language} hrefLang={o.language} className="text-sm text-gray-500 hover:text-gray-900 transition-colors">{o.name}</a>
              ))}
              <Link
                href={to('/docs')}
                className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors flex items-center gap-1.5"
              >
                <BookOpen className="w-4 h-4" />
                {word('All Docs')}
              </Link>
              <Link
                href={to('/')}
                className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                {word('Back to Home')}
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Content Area */}
      {isHub ? (
        <main className="flex-1 pt-16">
          {children}
        </main>
      ) : (
        <div className="flex-1 pt-16 flex">
          {/* Sidebar Overlay (mobile) */}
          {sidebarOpen && (
            <div
              className="fixed inset-0 z-30 bg-black/30 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
          )}

          {/* Sidebar */}
          <aside
            className={`
              fixed top-16 bottom-0 left-0 z-40 w-64 bg-white border-r border-gray-200
              overflow-y-auto transition-transform duration-200 ease-in-out
              lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:translate-x-0 lg:z-0
              ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
            `}
          >
            <nav className="p-4 space-y-4">
              {CATEGORIES.map((category) => (
                <div key={category.label}>
                  <p className="px-3 pb-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    {labels?.categories[category.label] ?? category.label}
                  </p>
                  <div className="space-y-0.5">
                    {category.items.map((item) => {
                      const Icon = item.icon
                      const isActive = english === item.href

                      return (
                        <Link
                          key={item.href}
                          href={to(item.href)}
                          onClick={() => setSidebarOpen(false)}
                          className={`
                            flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors
                            ${isActive
                              ? 'bg-primary-50 text-primary-700 border-l-2 border-primary-600 ml-0'
                              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            }
                          `}
                        >
                          <Icon className={`w-4.5 h-4.5 flex-shrink-0 ${isActive ? 'text-primary-600' : 'text-gray-400'}`} />
                          {labels?.items[item.href] ?? item.navLabel ?? item.title}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>

          {/* Main Content */}
          <main className="flex-1 min-w-0">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              {children}
            </div>
          </main>
        </div>
      )}

    </div>
  )
}
