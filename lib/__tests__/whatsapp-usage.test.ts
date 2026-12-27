import { it, expect } from 'vitest'
import { usageMonths } from '../whatsapp-usage'

it('adds a month up by kind; what was sent before kinds were kept is "other"', () => {
  const r = (o: object) => ({ month: '2026-12-01', kind: 'reply', category: 'service', sent: 1, charged: 0, failed: 0, ...o })
  expect(usageMonths([
    r({ month: '2026-11-01', kind: null, category: null, sent: 9 }),
    r({ sent: 10, failed: 2 }), r({ kind: 'template', category: 'UTILITY', sent: 3, charged: 2 }), r({ kind: 'template', category: 'marketing', sent: 1, charged: 1 }), r({ kind: 'template', category: null, sent: 4 }),
  ])).toEqual([
    { month: '2026-12-01', replies: 10, utility: 3, marketing: 1, other: 4, total: 18, charged: 3, failed: 2 },
    { month: '2026-11-01', replies: 0, utility: 0, marketing: 0, other: 9, total: 9, charged: 0, failed: 0 },
  ])
})
