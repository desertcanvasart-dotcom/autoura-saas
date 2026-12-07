import type { Metadata } from 'next'
import { Inter } from "next/font/google"
import "./globals.css"
import ClientShell from './ClientShell'
import JsonLd from '@/components/seo/JsonLd'
import { BRAND, SITE_URL, siteGraph } from '@/lib/seo/site'

const inter = Inter({ subsets: ["latin"] })

// Server root layout so site-wide metadata exists at all. Chrome selection
// and the provider tree live in ClientShell (client component).
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Autoura — Run Your Whole Travel Agency from One Place',
    template: '%s · Autoura',
  },
  description:
    BRAND.description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'Autoura',
    title: 'Autoura — Run Your Whole Travel Agency from One Place',
    description:
      'From the first message to the five-star review: enquiries, quotes, trips and profit in one place.',
    url: '/',
    locale: 'en_US',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Autoura — run your whole travel agency from one place' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Autoura — Tour Operator Software',
    description:
      'From the first message to the five-star review: enquiries, quotes, trips and profit in one place.',
    images: ['/og.png'],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        <JsonLd data={siteGraph()} />
        <ClientShell>{children}</ClientShell>
      </body>
    </html>
  )
}
