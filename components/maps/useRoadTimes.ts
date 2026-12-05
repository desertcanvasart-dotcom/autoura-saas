'use client'

// The company's own road times (Settings → Road times, migration 497), for the
// drive checks in the day editor and the Pricing Grid (lib/maps/day-drives).
// Empty until loaded, or when the read fails: the shared road figures apply.

import { useEffect, useState } from 'react'
import type { RoadTimeRow } from '@/lib/maps/road-times'

export function useRoadTimes(): RoadTimeRow[] {
  const [rows, setRows] = useState<RoadTimeRow[]>([])
  useEffect(() => {
    let live = true
    fetch('/api/settings/road-times', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(j => { if (live && j?.success && Array.isArray(j.data?.rows)) setRows(j.data.rows) })
      .catch(() => {})
    return () => { live = false }
  }, [])
  return rows
}
