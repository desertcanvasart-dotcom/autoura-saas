// The trip map's labels in the staff member's language. The map also stands on
// the traveller's pages, which hand it their own (lib/customer-language).

import { msg, type Words } from '@/lib/i18n/core'

const LABELS = [
  msg('Route map'), msg('{n} stop'), msg('{n} stops'), msg('By road'), msg('Flight'), msg('Train'), msg('Nile cruise'), msg('Transfer'),
  msg('Transport not set'), msg('Hotels'), msg('Sites'), msg('Guide and driver updates'), msg('Not on the map yet:'), msg('Day'), msg('Days'),
]

export const mapLabels = (t: Words['t']): Record<string, string> => Object.fromEntries(LABELS.map(label => [label, t(label)]))
