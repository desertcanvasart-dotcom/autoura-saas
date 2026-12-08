'use client'

// Requests with nothing for 21 days, to be closed together. Those still
// waiting for OUR answer are apart: "no reply from the customer" is not why
// they were lost.

import type { ReactNode } from 'react'
import { QUIET_DAYS } from '@/lib/sales/quiet'
import type { SalesCard } from '@/lib/sales/board'

export default function QuietList({ cards, renderCard, chooseAll }: { cards: SalesCard[]; renderCard: (c: SalesCard) => ReactNode; chooseAll: (cards: SalesCard[]) => ReactNode }) {
  const groups = [
    { key: 'theirs', title: 'They stopped answering', hint: 'Nobody is waiting for our reply.', cards: cards.filter(c => !c.waitingSince) },
    { key: 'ours', title: 'Still waiting for our answer', hint: 'They wrote last. Reply, or close them with the true reason.', cards: cards.filter(c => c.waitingSince) },
  ].filter(g => g.cards.length > 0)

  if (groups.length === 0) return <p className="py-12 text-center text-sm text-gray-500">Nothing has gone quiet.</p>

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">No message, quote or other step for {QUIET_DAYS} days. Nothing closes by itself. If they write again after you close them as lost, the request reopens.</p>
      {groups.map(g => (
        <section key={g.key} aria-labelledby={`quiet-${g.key}`}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
            <h2 id={`quiet-${g.key}`} className="text-sm font-semibold text-gray-900">{g.title} <span className="font-medium text-gray-500 tabular-nums">{g.cards.length}</span></h2>
            <p className="text-sm text-gray-500">{g.hint}</p>
            {chooseAll(g.cards)}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{g.cards.map(renderCard)}</ul>
        </section>
      ))}
    </div>
  )
}
