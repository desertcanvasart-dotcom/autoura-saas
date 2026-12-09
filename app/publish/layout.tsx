'use client'

import SettingsFrame from '@/components/nav/SettingsFrame'

// Publish is in Settings › Company & brand (operator, 2026-12-09) and keeps
// its /publish addresses, as the rate sheets keep /rates.
export default function PublishLayout({ children }: { children: React.ReactNode }) {
  return <SettingsFrame>{children}</SettingsFrame>
}
