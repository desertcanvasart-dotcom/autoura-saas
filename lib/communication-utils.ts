// Email and WhatsApp integration utilities

// The signer of client emails. Was a hardcoded person at one company —
// every tenant's itinerary emails were signed "Islam Mohamed, Travel2Egypt".
// Callers pass the tenant's identity; blanks render nothing.
import { msg } from '@/lib/i18n/core'

export interface EmailSignerInfo {
  name?: string
  company?: string
  email?: string
  phone?: string
  website?: string
}

export function generateWhatsAppMessage(
  signer: EmailSignerInfo,
  clientName: string,
  tripName: string,
  /** Already formatted for its currency. */
  totalPrice: string
): string {
  // It promised "Everything is included: professional guide, transportation,
  // entrance fees…" whatever the trip held, and an "Egypt adventure".
  return `Hi ${clientName}! 👋

Thank you for your interest in ${tripName}!

I've prepared your itinerary with the day-by-day programme and the price.

💰 Total: ${totalPrice}

The itinerary PDF has been sent to your email.

Ready to confirm? Just reply here${signer.phone ? ` or call ${signer.phone} 📞` : ''}

Best regards,
${signer.company || ''}`
}

export function generateWhatsAppLink(phoneNumber: string, message: string): string {
  const cleanPhone = phoneNumber.replace(/\D/g, '')
  const encodedMessage = encodeURIComponent(message)
  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`
}

/** Dialling codes for the countries operators run trips in (Settings → operating country). */
const DIAL_CODES: Record<string, string> = {
  egypt: '20', morocco: '212', jordan: '962', tunisia: '216', turkey: '90', türkiye: '90',
  greece: '30', 'united arab emirates': '971', uae: '971', japan: '81', italy: '39',
  spain: '34', france: '33', portugal: '351', 'united kingdom': '44', uk: '44',
}

/** The dialling code of a country name, or null when unknown. */
export function dialCodeForCountry(country: string | null | undefined): string | null {
  return DIAL_CODES[String(country ?? '').trim().toLowerCase()] ?? null
}

/**
 * A phone number as wa.me wants it: digits with the country code, no "+".
 * A local number (leading trunk 0) takes the agency's own country code. It
 * used to take Egypt's whatever the agency — and any 11-digit number starting
 * with 1 was made Egyptian too, which turned every US/Canadian "1 415 555 1234"
 * into a wrong recipient. A number already in international form is kept.
 */
export function formatPhoneForWhatsApp(phone: string, operatingCountry?: string | null): string {
  let cleaned = phone.replace(/[\s\-().]/g, '')
  if (cleaned.startsWith('00')) cleaned = '+' + cleaned.slice(2)
  if (!cleaned.startsWith('+') && cleaned.startsWith('0')) {
    const code = dialCodeForCountry(operatingCountry)
    if (code) cleaned = '+' + code + cleaned.substring(1)
  }
  return cleaned.replace(/^\+/, '')
}

export const NO_COUNTRY_WARNING =
  msg('This number has no country code and your agency has no country set — pick the chat in WhatsApp, and set your country in Settings → Company (or save the number as +20…).')

/**
 * The number for a wa.me link, or none with a warning: a local number (trunk
 * 0) that no country could complete would open a chat with a number that
 * does not exist — or the wrong person (2026-10-30: every agency's country
 * was empty). Better no recipient, and say why.
 */
export function whatsappRecipient(raw: string | null | undefined, operatingCountry?: string | null): { phone: string | null; warning: string | null } {
  if (!raw || !raw.trim()) return { phone: null, warning: null }
  const phone = formatPhoneForWhatsApp(raw, operatingCountry)
  if (!/^[0-9]{8,15}$/.test(phone) || phone.startsWith('0')) return { phone: null, warning: NO_COUNTRY_WARNING }
  return { phone, warning: null }
}
