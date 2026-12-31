// ============================================
// Asking for the booking, from the screen
// ============================================
// Shared by Convert to Booking and "They said yes". Services with no price,
// or a full day on the Capacity Calendar: the person is asked, and the same
// request goes again with their answer. Null when they said no.

import { msg } from '@/lib/i18n/core'
import { asWritten, type Say } from '@/lib/quotes/post-asking'

interface Ask { title: string; message: string; confirmText: string; variant: 'warning' }

export async function postBooking(
  body: { quote_id: string; quote_type: 'b2c' | 'b2b'; said_yes?: true },
  confirm: (ask: Ask) => Promise<boolean>,
  /** The questions in the screen's language. */
  say: Say = asWritten,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the route's JSON
): Promise<{ res: Response; data: any } | null> {
  const extra: { allow_incomplete?: true; override_capacity?: true } = {}
  const post = async () => {
    const res = await fetch('/api/bookings/from-quote', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...extra }),
    })
    return { res, data: await res.json().catch(() => ({})) }
  }
  let answer = await post()
  // Unpriced services: the operator decides.
  if (answer.res.status === 422 && Array.isArray(answer.data.gaps) && answer.data.gaps.length > 0) {
    if (!(await confirm({
      title: say(msg('Some services have no price')),
      message: `${say(answer.data.error, { gaps: answer.data.gaps })}\n\n${say(msg("Book it as it is? The booking keeps the quote's price; the missing services are not charged."))}`,
      confirmText: say(msg('Book as it is')), variant: 'warning',
    }))) return null
    extra.allow_incomplete = true
    answer = await post()
  }
  // A full or closed day: a manager or admin may book it anyway; anyone else is told why.
  if (answer.res.status === 409 && Array.isArray(answer.data.capacity) && answer.data.capacity.length > 0 && answer.data.can_override) {
    if (!(await confirm({
      title: say(msg('Over capacity')), message: `${say(answer.data.error)}\n\n${say(msg('Book it anyway?'))}`, confirmText: say(msg('Book anyway')), variant: 'warning',
    }))) return null
    extra.override_capacity = true
    answer = await post()
  }
  return answer
}
