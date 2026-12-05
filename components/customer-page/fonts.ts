// ============================================
// The typefaces a customer page can use (lib/customer-page/look.ts)
// ============================================
// Loaded through next/font at build time and served from our own origin — no
// request to Google from a customer's browser. preload is off for every face:
// a page only downloads the three it actually uses. display: swap with Next's
// metric-matched fallbacks keeps the layout steady while they load.

import {
  Cormorant_Garamond, Source_Serif_4, Newsreader, DM_Sans, Inter, Playfair_Display,
  Source_Sans_3, DM_Serif_Display, Poppins, Nunito, Nunito_Sans, Outfit, Manrope,
} from 'next/font/google'
import type { CustomerFontKey, CustomerLook } from '@/lib/customer-page/look'

// next/font reads these options at build time, so each call spells them out.
// Every face that has a variable version is loaded as one, with no weight
// list: a weight list can make Turbopack fail the build ("next/font/google
// queries have exactly one entry"), depending on the font files Google
// serves at that moment. Source Serif 4 failed that way (384dde0f), then
// Newsreader on the 2026-12-05 deploy of a build GitHub had just passed.
// Only Poppins and DM Serif Display have no variable version.
const cormorant = Cormorant_Garamond({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, style: ['normal', 'italic'], variable: '--cpf-cormorant' })
const sourceSerif = Source_Serif_4({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, variable: '--cpf-source-serif' })
const newsreader = Newsreader({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, style: ['normal', 'italic'], variable: '--cpf-newsreader' })
const dmSans = DM_Sans({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, variable: '--cpf-dm-sans' })
const inter = Inter({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, variable: '--cpf-inter' })
const playfair = Playfair_Display({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, variable: '--cpf-playfair' })
const sourceSans = Source_Sans_3({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, variable: '--cpf-source-sans' })
const dmSerif = DM_Serif_Display({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, weight: '400', variable: '--cpf-dm-serif' })
const poppins = Poppins({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, weight: ['400', '500', '600'], variable: '--cpf-poppins' })
const nunito = Nunito({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, variable: '--cpf-nunito' })
const nunitoSans = Nunito_Sans({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, variable: '--cpf-nunito-sans' })
const outfit = Outfit({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, variable: '--cpf-outfit' })
const manrope = Manrope({ subsets: ['latin', 'latin-ext'], display: 'swap', preload: false, variable: '--cpf-manrope' })

type Face = { variable: string; style: { fontFamily: string } }

const FACES: Record<CustomerFontKey, Face> = {
  cormorant, source_serif: sourceSerif, newsreader, dm_sans: dmSans, inter, playfair,
  source_sans: sourceSans, dm_serif: dmSerif, poppins, nunito, nunito_sans: nunitoSans, outfit, manrope,
}

const SERIF = new Set<CustomerFontKey>(['cormorant', 'source_serif', 'newsreader', 'playfair', 'dm_serif'])
const stack = (k: CustomerFontKey) => `${FACES[k].style.fontFamily}, ${SERIF.has(k) ? 'Georgia, serif' : 'system-ui, sans-serif'}`

/** The class names that define the chosen faces' variables, and the CSS
 *  properties the page's stylesheet reads (--cp-font-display/body/ui). */
export function lookFonts(look: CustomerLook): { className: string; style: Record<string, string> } {
  const keys = [...new Set([look.fonts.display, look.fonts.body, look.fonts.ui])]
  return {
    className: keys.map(k => FACES[k].variable).join(' '),
    style: {
      '--cp-font-display': stack(look.fonts.display),
      '--cp-font-body': stack(look.fonts.body),
      '--cp-font-ui': stack(look.fonts.ui),
    },
  }
}
