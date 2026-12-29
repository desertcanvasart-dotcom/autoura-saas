import { approvalStore } from '@/lib/approvals/store'
import { quoteCompleteness } from '@/lib/pricing/quote-completeness'

/** What an approver is told is missing on quote 'q' of company 't'. */
export async function createApprovalStoreQuote(db: never) {
  const q = await approvalStore(db).quote('t', 'b2c_quotes', 'q')
  return quoteCompleteness(q?.services_snapshot).gaps
}
