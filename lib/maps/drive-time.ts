// On its own so a page that only writes a driving time does not load the
// city and road tables with it (lib/maps/road-times).

/** 205 → "3h25"; 45 → "45 min". */
export function formatDriveTime(minutes: number): string {
  const m = Math.round(minutes)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60), r = m % 60
  return r === 0 ? `${h}h` : `${h}h${String(r).padStart(2, '0')}`
}
