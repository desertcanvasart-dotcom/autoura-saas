// ============================================
// "Pay your deposit" — on the quote page once they accept (migration 548)
// ============================================
// The owner's rule (2026-12-19): accept the offer, and the link to pay the
// deposit is there at once; the rest is paid on arrival. The link is the
// company's (a Tab link per customer, or a general one); Autoura takes no
// money and records the payment when the office does. Without a link yet,
// the box says it is coming, and the team was told to add it.

import { customerStyles as s } from '@/components/customer-page/CustomerFrame'

export function PayDeposit({ link, title, text, button, coming, paidNote, rest }: {
  link: string | null
  title: string
  /** "Thank you for accepting. … pay the 10% deposit (120 EUR)." */
  text: string
  button: string
  /** Shown instead of text and button while there is no link. */
  coming: string
  paidNote: string
  /** "The rest (1,080 EUR) is paid on arrival.", or null. */
  rest: string | null
}) {
  return (
    <div className={s.notice} style={{ marginTop: 18 }} id="pay-deposit">
      <h3 className={s.h3} style={{ fontSize: '1.2rem' }}>{title}</h3>
      {link ? (
        <>
          <p className={s.small} style={{ marginTop: 8 }}>{text}{rest ? ` ${rest}` : ''}</p>
          <div className={s.priceActions} style={{ marginTop: 14 }}>
            <a className={s.button} href={link} target="_blank" rel="noopener noreferrer">{button}</a>
          </div>
          <p className={s.small} style={{ marginTop: 10, opacity: 0.75 }}>{paidNote}</p>
        </>
      ) : (
        <p className={s.small} style={{ marginTop: 8 }}>{coming}{rest ? ` ${rest}` : ''}</p>
      )}
    </div>
  )
}
