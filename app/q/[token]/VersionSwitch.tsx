import Link from 'next/link'
import { formatMoney } from '@/lib/currency-totals'
import type { VersionOption } from '@/lib/quotes/version-switch'
import t from '@/components/customer-page/trip-story.module.css'

/** The trip's versions side by side. Each opens its own page at the same place (`anchor`). */
export default function VersionSwitch({ options, anchor }: { options: VersionOption[]; anchor: 'versions' | 'your-price' }) {
  return (
    <nav aria-label="Versions of this trip">
      <ul className={t.versionList}>
        {options.map(o => (
          <li key={o.token}>
            <Link href={`/q/${o.token}#${anchor}`} prefetch={false} aria-current={o.current ? 'page' : undefined}
              className={`${t.version} ${o.current ? t.versionCurrent : ''}`}>
              <span className={t.versionLabel}>{o.label}</span>
              <span className={t.versionPrice}>{formatMoney(o.total, o.currency)}</span>
              <span className={t.versionNote}>
                {o.perPerson != null && `${formatMoney(o.perPerson, o.currency)} per person · `}{o.current ? 'You are looking at this one' : 'See this version'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
