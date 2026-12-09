import { buildPageMetadata } from '@/lib/seo/site'

export const metadata = buildPageMetadata({
  title: 'Data Deletion',
  description:
    'How to have your data deleted from Autoura: your account, your agency, data from Facebook and WhatsApp, and travellers whose messages an agency keeps.',
  path: '/data-deletion',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
