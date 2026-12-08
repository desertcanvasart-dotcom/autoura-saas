'use client'

import { usePathname } from 'next/navigation'
import SettingsFrame from '@/components/nav/SettingsFrame'
import { inSettingsArea } from '@/lib/nav/config'

// The rate sheets are in Settings › Rates and keep their /rates addresses.
// Extras, filed here too, is a product: the main sidebar's, with no frame.
export default function RatesLayout({ children }: { children: React.ReactNode }) {
  return inSettingsArea(usePathname()) ? <SettingsFrame>{children}</SettingsFrame> : <>{children}</>
}
