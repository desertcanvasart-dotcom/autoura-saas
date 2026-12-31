// ============================================
// A send that may have to ask first
// ============================================
// The send, link and PDF routes answer 422 with `gaps` (services with no
// price) or `expired` (prices used outside their dates). The person is asked,
// and the same request goes again with their answer: `allow_incomplete`, or
// `confirm_expired` with exactly the prices they were shown.

import { msg } from '@/lib/i18n/core'
import type { ExpiredPrice } from '@/lib/pricing/expired-prices'

export interface Answers { allow_incomplete?: true; confirm_expired?: string[] }
/** What a refusal was about, for a screen that says it in its own language. */
export interface Refusal { gaps?: unknown[]; expired?: ExpiredPrice[] }
/** The words for it; as the route wrote them when nothing else is given. */
export type Say = (english: string, data?: Refusal) => string
export const asWritten: Say = english => english
export interface Ask {
  gaps: (error: string, data: Refusal) => Promise<boolean>
  expired: (error: string, data: Refusal) => Promise<boolean>
}

/** The last answer, or null when the person said no. */
export async function postAsking(send: (answers: Answers) => Promise<Response>, ask: Ask, start: Answers = {}): Promise<Response | null> {
  const answers: Answers = { ...start }
  let response = await send(answers)
  // Several versions of a quote each have prices of their own to ask about.
  for (let i = 0; i < 20 && response.status === 422; i++) {
    const data = await response.clone().json().catch(() => null) as ({ error?: string } & Refusal) | null
    if (data?.gaps?.length && !answers.allow_incomplete) {
      if (!(await ask.gaps(data.error ?? '', { gaps: data.gaps }))) return null
      answers.allow_incomplete = true
    } else if (data?.expired?.length) {
      const seen = answers.confirm_expired ?? []
      const fresh = data.expired.map(e => e.key).filter(k => !seen.includes(k))
      if (fresh.length === 0) return response
      if (!(await ask.expired(data.error ?? '', { expired: data.expired }))) return null
      answers.confirm_expired = [...seen, ...fresh]
    } else return response
    response = await send(answers)
  }
  return response
}

/** The answers in an address, for the PDF downloads. */
export function answersQuery(a: Answers): string {
  const q = new URLSearchParams()
  if (a.allow_incomplete) q.set('allow_incomplete', 'true')
  if (a.confirm_expired?.length) q.set('confirm_expired', a.confirm_expired.join(','))
  const s = q.toString()
  return s ? `?${s}` : ''
}

export const EXPIRED_ASK = msg('Use these prices as they are? Your name and the time are kept.')
