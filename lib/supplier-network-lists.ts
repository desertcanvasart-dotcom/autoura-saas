// ============================================
// The network profile's cities and languages: picked from fixed lists
// ============================================
// Suppliers used to type them as free text ("الاقصر وأسوان", "الإنجليزية
// والروسية"), so a search for Luxor or English never found them and the
// English-only rule (D3) did not hold. The profile form offers these lists;
// what was typed before is read on the server by lib/supplier-network-picks
// (kept out of here so its Arabic name maps never reach a browser bundle).

import { msg } from '@/lib/i18n/core'
import { EGYPT_CITIES } from '@/lib/constants/egypt-cities'

export const NETWORK_CITIES: readonly string[] = EGYPT_CITIES

export const NETWORK_LANGUAGES: readonly string[] = [
  msg('English'), msg('Arabic'), msg('French'), msg('German'), msg('Spanish'), msg('Italian'), msg('Portuguese'), msg('Russian'),
  msg('Ukrainian'), msg('Polish'), msg('Czech'), msg('Hungarian'), msg('Romanian'), msg('Greek'), msg('Dutch'), msg('Swedish'),
  msg('Norwegian'), msg('Danish'), msg('Finnish'), msg('Turkish'), msg('Hebrew'), msg('Persian'), msg('Hindi'), msg('Chinese'),
  msg('Japanese'), msg('Korean'), msg('Thai'), msg('Vietnamese'), msg('Indonesian'), msg('Malay'),
]
