// ============================================
// What staff may change on a sales case
// ============================================
// Everything else on the board follows the records. Pure: the route validates
// with this and the tests share it.

import { msg } from '@/lib/i18n/core'
import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import { isUuid } from '@/lib/agents/queries'
import { NOT_ENQUIRY, type NotEnquiry } from './stage'

export type CaseAction =
  | { action: 'quoted'; amount: number; currency: string }
  | { action: 'lost'; reason: string; note: string | null }
  | { action: 'not_enquiry'; kind: NotEnquiry }
  | { action: 'reopen' }
  | { action: 'assign'; assignedTo: string | null }

export function parseCaseAction(body: unknown): CaseAction | { error: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  // AssigneeSelect sends only { assigned_to }.
  if (b.action === undefined && 'assigned_to' in b) {
    if (b.assigned_to === null || b.assigned_to === '') return { action: 'assign', assignedTo: null }
    return isUuid(b.assigned_to) ? { action: 'assign', assignedTo: b.assigned_to } : { error: msg('Choose a person from your team.') }
  }
  switch (b.action) {
    case 'quoted': {
      const amount = Math.round(Number(b.amount) * 100) / 100
      if (!Number.isFinite(amount) || amount <= 0 || amount >= 1e9) return { error: msg('Enter the price you gave the customer.') }
      if (!(SUPPORTED_CURRENCIES as readonly unknown[]).includes(b.currency)) return { error: msg('Choose a currency.') }
      return { action: 'quoted', amount, currency: b.currency as string }
    }
    case 'lost': {
      const reason = typeof b.reason === 'string' ? b.reason.trim() : ''
      if (!/^[a-z0-9_]{1,50}$/.test(reason)) return { error: msg('Choose a reason.') }
      const note = typeof b.note === 'string' ? b.note.trim() : ''
      if (note.length > 500) return { error: msg('Keep the note under 500 characters.') }
      return { action: 'lost', reason, note: note || null }
    }
    case 'not_enquiry':
      return typeof b.kind === 'string' && Object.hasOwn(NOT_ENQUIRY, b.kind)
        ? { action: 'not_enquiry', kind: b.kind as NotEnquiry } : { error: msg('Say what it was.') }
    case 'reopen': return { action: 'reopen' }
    default: return { error: msg('Unknown action.') }
  }
}

/** The columns an action writes. `by` is the login behind it. */
export function caseUpdate(a: CaseAction, by: string, now: Date) {
  const at = now.toISOString()
  const stamp = { updated_by: by, updated_at: at }
  const open = { closed_as: null, closed_at: null, closed_by: null, lost_reason: null, lost_note: null }
  switch (a.action) {
    case 'quoted': return { ...stamp, manual_quote_amount: a.amount, manual_quote_currency: a.currency, manual_quoted_at: at }
    case 'lost': return { ...stamp, closed_as: 'lost', closed_at: at, closed_by: by, lost_reason: a.reason, lost_note: a.note }
    case 'not_enquiry': return { ...stamp, ...open, closed_as: 'not_enquiry', closed_at: at, closed_by: by, lost_reason: a.kind }
    case 'reopen': return { ...stamp, ...open }
    case 'assign': return { ...stamp, assigned_to: a.assignedTo }
  }
}
