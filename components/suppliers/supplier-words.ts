// What the supplier screens say, in the staff member's language: a supplier's
// kind and status, and the refusals that carry a name or a count. The codes
// are stored in English; a kind the company named itself is shown as typed.

import type { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { pluralize } from '@/lib/vocabulary-ui'

type I18n = Pick<ReturnType<typeof useI18n>, 't' | 'tn' | 'language'>

/** The words every company starts with (migration 334), one and several. */
export const KIND_WORDS = [
  msg('Hotel'), msg('Transport Company'), msg('Airline'), msg('Train Operator'), msg('Driver'), msg('Guide'), msg('Cruise'),
  msg('Activity Provider'), msg('Attraction'), msg('Tour Operator'), msg('Ground Handler'), msg('Restaurant'), msg('Shop'), msg('Other'),
  msg('Hotels'), msg('Transport Companies'), msg('Airlines'), msg('Train Operators'), msg('Drivers'), msg('Guides'), msg('Cruises'),
  msg('Activity Providers'), msg('Attractions'), msg('Tour Operators'), msg('Ground Handlers'), msg('Restaurants'), msg('Shops'), msg('Others'),
  // What a guide speaks, how a property is classed, what a transport company drives.
  msg('Arabic'), msg('Chinese'), msg('Dutch'), msg('English'), msg('French'), msg('German'), msg('Italian'), msg('Japanese'), msg('Polish'),
  msg('Portuguese'), msg('Russian'), msg('Spanish'),
  msg('Resort'), msg('Apartment'), msg('Guesthouse'), msg('Camp'),
  msg('Sedan'), msg('SUV'), msg('Van'), msg('Minivan'), msg('Minibus'), msg('Bus'), msg('Horse Carriage'),
]

const STATUS_WORDS: Record<string, string> = { active: msg('Active'), inactive: msg('Inactive'), pending: msg('Pending') }
export const supplierStatus = ({ t }: Pick<I18n, 't'>, status: string) => t(STATUS_WORDS[status] ?? status)

/** Several of a kind. English plurals are made by rule; another language's are
 *  in its list, and a word the company typed is left as it is. */
export function severalOf({ t, language }: Pick<I18n, 't' | 'language'>, label: string): string {
  const plural = pluralize(label)
  if (language === 'en') return plural
  const said = t(plural, undefined, 'supplier')
  return said === plural ? t(label) : said
}

const SHIP_HOTEL_TRAIN: Record<string, string> = {
  ship: msg('This supplier already has a ship named "{name}"'),
  hotel: msg('This supplier already has a hotel named "{name}"'),
  train: msg('This supplier already has a train named "{name}"'),
}

/** Why the server said no. It answers in English, with the name or count inside. */
export function supplierRefusal({ t, tn, language }: I18n, error: string): string {
  if (language === 'en') return error
  const inUse = /^(\d+) rate\(s\) are priced on this supplier's ships/.exec(error)
  if (inUse) {
    return tn(Number(inUse[1]), {
      one: "{count} rate is priced on this supplier's ships, hotels or trains. Delete it first, or mark the supplier inactive.",
      other: "{count} rates are priced on this supplier's ships, hotels or trains. Delete them first, or mark the supplier inactive.",
    })
  }
  const twice = /^This supplier already has a (ship|hotel|train) named "([\s\S]*)"$/.exec(error)
  if (twice) return t(SHIP_HOTEL_TRAIN[twice[1]], { name: twice[2] })
  const kinds = /^None of this supplier's kinds \((.+)\) is in your vocabulary/.exec(error)
  if (kinds) {
    return t("None of this supplier's kinds ({kinds}) is in your vocabulary. Add one under Settings → Your vocabulary.", { kinds: kinds[1].split(', ').map(k => t(k)).join(', ') })
  }
  const map = /^The map search answered (\d+)\./.exec(error)
  if (map) return t('The map search answered {code}. Try again, or paste a map link instead.', { code: map[1] })
  return t(error)
}
