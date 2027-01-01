// The ready-made choices every new company starts with: the built-in labels of
// Settings → Your vocabulary, seeded by the migrations. They live in the
// database, so the word lists would not know them; this list makes them known.
// A label the company typed itself is never translated. Airline names stay as
// they are. i18n.test.ts checks the migrations against the word lists.

import { msg } from './core'

export const READY_MADE_CHOICES = [
  msg('Ancient Sites'), msg('Museums'), msg('Desert Safari'), msg('Water Activities'), msg('Cultural Experience'), msg('Religious Sites'), msg('Nature & Wildlife'), msg('Entertainment'), msg('Shopping Tours'), msg('Shows & Events'), msg('Nile Experience'), msg('Local Transport'),
  msg('30 minutes'), msg('1 hour'), msg('1.5 hours'), msg('2 hours'), msg('3 hours'), msg('4 hours'), msg('Half Day (4-5h)'), msg('Full Day (6-8h)'), msg('Extended Day (8-10h)'), msg('Multi-Day'),
  msg('Per Unit'), msg('Flat Rate'), msg('Rate multiplied by number of travelers'), msg('Flat rate per boat/vehicle/ride'), msg('Single price regardless of group size'), msg('Per-person rate drops as the group grows'),
  msg('Guided Tour'), msg('Self-Guided'), msg('Excursion'), msg('Day Trip'), msg('Half-Day Trip'), msg('Experience'), msg('Workshop'), msg('Ride'),
  msg('boat'), msg('felucca'), msg('ride'), msg('quad'), msg('vehicle'), msg('ticket'), msg('group'), msg('session'), msg('person'),
  msg('Both directions'), msg('Meet & Greet'), msg('Customs Assist'), msg('Full Service'), msg('VIP Service'),
  msg('Temple'), msg('Pyramid'), msg('Museum'), msg('Tomb'), msg('Church'), msg('Mosque'), msg('Fortress'), msg('Palace'), msg('Free Entry'), msg('Donation Based'), msg('Included in Package'),
  msg('Room Only'), msg('Bed & Breakfast'), msg('Half Board'), msg('Full Board'), msg('All Inclusive'), msg('Standard Cabin'), msg('Deluxe Cabin'), msg('Suite'),
  msg('Egyptian'), msg('Mediterranean'), msg('Middle Eastern'), msg('Asian'), msg('Seafood'), msg('Lebanese'), msg('Turkish'), msg('Indian'), msg('Nut-Free'),
  msg('Economy'), msg('First Class'), msg('Daily'), msg('Weekdays Only'), msg('Weekends Only'), msg('Mon/Wed/Fri'), msg('Tue/Thu/Sat'), msg('Weekly'), msg('Charter/On Demand'),
  msg('Half Day (4h)'), msg('Full Day (8h)'), msg('Meet & Assist day'), msg('Extended (10h+)'), msg('Hourly'),
  msg('Egyptologist'), msg('Senior guide'), msg('Licensed Guide'), msg('Local Guide'), msg('Driver Guide'), msg('Birdwatching Guide'), msg('Bedouin Guide'), msg('Throughout guide'),
  msg('Porter'), msg('Check-in Assist'), msg('Check-out Assist'),
  msg('Nile View'), msg('Sea View'), msg('Pyramid View'), msg('Garden View'), msg('Pool View'), msg('Upper Floor'), msg('Half Board (HB)'), msg('Full Board (FB)'), msg('All Inclusive (AI)'), msg('Ultra All Inclusive (UAI)'),
  msg('Brunch'), msg('Snack'), msg('Summer'), msg('Winter'), msg('Hotel Restaurant'), msg('Cruise Restaurant'), msg('Street Food'), msg('Half Twin Cabin'), msg('Single Cabin'),
  msg('Half Day Tour'), msg('Felucca'), msg('Motorboat'), msg('Boat Crew'), msg('Per Day'), msg('Per Service'), msg('Per Cruise'), msg('Per Night'),
  msg('Second Class AC'), msg('Second Class'), msg('Third Class'), msg('Business Class'),
  msg('Intercity Drop-off'), msg('Outside Dinner Transfer'), msg('Sound & Light Transfer'), msg('4x4'),
]
