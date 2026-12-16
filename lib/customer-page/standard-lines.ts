// ============================================
// What a company always includes, and never does
// ============================================
// Settings → Customer pages → Included and not included. Lines the company
// wants on every trip ("Bottled water: one bottle per person each day"),
// added to what the trip's own priced services already say on the quote page,
// the trip page, the quote PDF and the itinerary PDF. Each company writes its
// own: nothing is added for a company that wrote none.
//
// English here; the customer's language comes from the approved translations,
// like the rest of the page (lib/customer-language).
//
// Pure: the settings screen, the pages and the PDFs share it.

import { z } from 'zod'

export const MAX_STANDARD_LINES = 12

export const standardLineSchema = z.object({
  heading: z.string().trim().min(1).max(80),
  text: z.string().trim().min(1).max(240).optional(),
  /** Only on a trip with a vehicle (parking): a trip without one never says it. */
  vehicleOnly: z.boolean().optional(),
})
export type StandardLine = z.infer<typeof standardLineSchema>

export interface StandardLines { included: StandardLine[]; notIncluded: StandardLine[] }
export const NO_STANDARD_LINES: StandardLines = { included: [], notIncluded: [] }

export interface StandardItem { heading: string; text: string | null }
export interface StandardItems { included: StandardItem[]; notIncluded: StandardItem[] }
export const NO_STANDARD_ITEMS: StandardItems = { included: [], notIncluded: [] }

/** A stored list; a line that fails validation is skipped, never an error. */
function readLines(v: unknown): StandardLine[] {
  if (!Array.isArray(v)) return []
  return v.flatMap(x => {
    const r = standardLineSchema.safeParse(x)
    return r.success ? [r.data] : []
  }).slice(0, MAX_STANDARD_LINES)
}

/** The company's lines, from tenants.customer_page. */
export function readStandardLines(customerPage: unknown): StandardLines {
  const raw = (customerPage && typeof customerPage === 'object' ? customerPage : {}) as Record<string, unknown>
  return { included: readLines(raw.alwaysIncluded), notIncluded: readLines(raw.neverIncluded) }
}

/** The lines that are true of this trip. */
export function standardItems(lines: StandardLines, serviceTypes: Iterable<string | null | undefined>): StandardItems {
  const types = new Set([...serviceTypes].map(t => String(t ?? '').toLowerCase()))
  const vehicle = ['transportation', 'transport', 'transfer'].some(t => types.has(t))
  const items = (list: StandardLine[]) => list
    .filter(l => vehicle || !l.vehicleOnly)
    .map(l => ({ heading: l.heading, text: l.text ?? null }))
  return { included: items(lines.included), notIncluded: items(lines.notIncluded) }
}

/** lib/trip-page/story DEFAULT_NOT_INCLUDED's last item. */
export const CATCH_ALL = 'Anything not listed as included'

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** A trip's own list with the company's lines after it. One named like an
 *  item already there takes its place: it is the company's own wording. The
 *  catch-all ("Anything not listed as included") stays last. */
export function withStandard(list: StandardItem[], standard: StandardItem[]): StandardItem[] {
  const out = [...list]
  for (const item of standard) {
    const at = out.findIndex(o => same(o.heading, item.heading))
    if (at >= 0) out[at] = item
    else out.push(item)
  }
  const last = out.findIndex(o => same(o.heading, CATCH_ALL))
  if (last >= 0) out.push(...out.splice(last, 1))
  return out
}
