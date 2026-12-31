// The vehicle classes a transport voucher can name, and how they print.
// One list for the edit page's picker and the voucher PDF.
import { msg } from '@/lib/i18n/core'

export const VOUCHER_VEHICLE_TYPES: Record<string, string> = {
  sedan: msg('Sedan (1-3 pax)'),
  suv: msg('SUV / 4x4 (1-4 pax)'),
  minivan: msg('Minivan (4-6 pax)'),
  van: msg('Van (7-10 pax)'),
  minibus: msg('Minibus (11-20 pax)'),
  bus: msg('Bus (21+ pax)'),
  luxury_sedan: msg('Luxury Sedan'),
  luxury_van: msg('Luxury Van / Sprinter'),
}
