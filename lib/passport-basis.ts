// ============================================
// EU or non-EU prices, from the nationality
// ============================================
// Hotels and cruises are dearer for some passports. The owner's rule (answer
// 12 and decision 3.3, 2026-12-27): take it from the client's nationality;
// when that is not known, price on the higher of the two and say so.

export type PassportBasis = 'eu' | 'non_eu'

// The EU, with Iceland, Liechtenstein, Norway and Switzerland, as before
// (the AI quote builder's list). The United Kingdom is not in it.
const EU = `
austria austrian at|belgium belgian be|bulgaria bulgarian bg|croatia croatian croat hr|cyprus cypriot cy
czech czechia|denmark danish dane dk|estonia estonian ee|finland finnish finn fi|france french fr
germany german de|greece greek gr|hungary hungarian hu|iceland icelandic icelander is|ireland irish ie
italy italian it|latvia latvian lv|liechtenstein liechtensteiner li|lithuania lithuanian lt
luxembourg luxembourger luxembourgish lu|malta maltese mt|netherlands holland dutch nl|norway norwegian no
poland polish pole pl|portugal portuguese pt|romania romanian ro|slovakia slovak slovakian sk
slovenia slovene slovenian si|spain spanish spaniard es|sweden swedish swede se|switzerland swiss ch`
const EU_WORDS = new Set([...EU.split(/[\s|]+/).filter(Boolean), 'eu', 'czech republic', 'the netherlands'])
/** Says nothing about which. */
const UNCLEAR = new Set(['unknown', 'european', 'mixed', 'various', 'other', 'n a', 'na', 'none', 'tbc', 'tbd', 'not specified'])

/** null = not known, or a party of both. */
export function passportBasis(nationality: string | null | undefined): PassportBasis | null {
  const parts = String(nationality ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .split(/[,;/&+|]|\band\b/)
    .map(p => p.replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\b(citizens?|nationals?|passports?|holders?)\b/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  if (!parts.length || parts.some(p => UNCLEAR.has(p))) return null
  const eu = parts.filter(p => EU_WORDS.has(p)).length
  return eu === parts.length ? 'eu' : eu === 0 ? 'non_eu' : null
}

/** The basis that costs more; non-EU when they are the same. */
export const higherBasis = (euTotal: number, nonEuTotal: number): PassportBasis => (euTotal > nonEuTotal ? 'eu' : 'non_eu')

export const basisLabel = (b: PassportBasis) => (b === 'eu' ? 'EU' : 'non-EU')

export const unknownNationalityNote = (b: PassportBasis) =>
  `Nationality not known: priced at the higher, ${basisLabel(b)} rates. Ask before sending.`
