import { DEFAULT_MARGIN_PERCENT } from '@/lib/ai/parsing-utils'
import { cleanMarkupByType, type MarkupByType } from '@/lib/pricing/markup'

type Db = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any
}

/** The company's house markup, which the public rate and the staff tour cards
 *  are priced at: the general percentage and the types with their own
 *  (lib/pricing/markup). */
export async function houseMarkup(db: Db, tenantId: string): Promise<{ marginPercent: number; markupByType: MarkupByType | null }> {
  const { data: tenant, error } = await db.from('tenants').select('default_margin_percent, markup_by_type').eq('id', tenantId).maybeSingle()
  if (error) throw new Error(`reading the company: ${error.message}`)
  // null/absent is "not set" (25%), never 0%: Number(null) would be 0 and
  // publish every price at cost. A set 0% is a choice and is kept.
  const stored = tenant?.default_margin_percent
  const margin = stored === null || stored === undefined || stored === '' ? NaN : Number(stored)
  return {
    marginPercent: Number.isFinite(margin) && margin >= 0 ? margin : DEFAULT_MARGIN_PERCENT,
    markupByType: cleanMarkupByType(tenant?.markup_by_type),
  }
}
