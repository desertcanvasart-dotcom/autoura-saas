import Link from 'next/link'
import { formatMoney } from '@/lib/currency-totals'
import { PAGE_WORDS_EN, type PageWords } from '@/lib/customer-language/page-words'
import type { VersionOption } from '@/lib/quotes/version-switch'
import t from '@/components/customer-page/trip-story.module.css'

/** The trip's versions side by side. Each opens its own page at the same place (`anchor`). */
export default function VersionSwitch({ options, anchor, w = PAGE_WORDS_EN, tx = s => s, money = formatMoney }: {
  options: VersionOption[]; anchor: 'versions' | 'your-price'
  /** The page's language (lib/customer-language/quote-page). */
  w?: PageWords; tx?: (s: string) => string; money?: (amount: unknown, currency: unknown) => string
}) {
  return (
    <nav aria-label="Versions of this trip">
      <ul className={t.versionList}>
        {options.map(o => (
          <li key={o.token}>
            <Link href={`/q/${o.token}#${anchor}`} prefetch={false} aria-current={o.current ? 'page' : undefined}
              className={`${t.version} ${o.current ? t.versionCurrent : ''}`}>
              <span className={t.versionLabel}>{tx(o.label)}</span>
              <span className={t.versionPrice}>{money(o.total, o.currency)}</span>
              <span className={t.versionNote}>
                {o.perPerson != null && `${w.perPerson.replace('{price}', money(o.perPerson, o.currency))} · `}{o.current ? w.lookingAtThis : w.seeVersion}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
