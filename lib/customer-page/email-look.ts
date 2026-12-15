// ============================================
// A company's look, as an email can show it
// ============================================
// The quote email wears the same look as the page its button opens
// (lib/customer-page/look). Mail programs can do less than a browser: no SVG
// pictures (Gmail shows nothing), no web fonts (Gmail uses the next in the
// list), and no cropping, so a picture must arrive already cut to size.
// Pure: no database, no React.

import { DEFAULT_LOOK, type CustomerFontKey, type CustomerLook, type CustomerPalette } from './look'

export interface EmailLook {
  palette: CustomerPalette
  /** Font lists a mail program has without loading anything. */
  display: string
  body: string
  radius: string
  logoUrl: string | null
  /** The cover photo, cut to EMAIL_PHOTO. */
  photoUrl: string | null
  footerNote: string | null
}

export const EMAIL_PHOTO = { width: 600, height: 320 }

const SERIF: CustomerFontKey[] = ['cormorant', 'source_serif', 'newsreader', 'playfair', 'dm_serif']
const SERIF_STACK = 'Georgia, "Times New Roman", serif'
const SANS_STACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
const stack = (font: CustomerFontKey) => (SERIF.includes(font) ? SERIF_STACK : SANS_STACK)

const httpsPicture = (v: unknown): string | null => {
  if (typeof v !== 'string' || !v.startsWith('https://')) return null
  return /\.svg$/i.test(v.split(/[?#]/)[0]) ? null : v
}

/** The photo cut to the email's size, or null when its host cannot cut it: a tall photo would push the quote off the screen. */
export function emailPhoto(url: unknown): string | null {
  if (typeof url !== 'string') return null
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' || u.hostname !== 'cdn.sanity.io') return null
    // Twice the size shown, for sharp screens.
    u.search = new URLSearchParams({
      w: String(EMAIL_PHOTO.width * 2), h: String(EMAIL_PHOTO.height * 2), fit: 'crop',
      crop: 'focalpoint', 'fp-x': '0.5', 'fp-y': '0.62', fm: 'jpg', q: '75',
    }).toString()
    return u.toString()
  } catch {
    return null
  }
}

export function emailLook(look: CustomerLook, o: { uploadedLogo?: unknown; tripPhotos?: unknown[] } = {}): EmailLook {
  return {
    palette: look.palette,
    display: stack(look.fonts.display),
    body: stack(look.fonts.body),
    radius: look.corners === 'square' ? '0' : '8px',
    // The page's logo is often an SVG: then the one uploaded in Settings → Organization.
    logoUrl: httpsPicture(look.logoUrl) ?? httpsPicture(o.uploadedLogo),
    // The photo the page opens with: the trip's own, else the company's.
    photoUrl: [...(o.tripPhotos ?? []), look.heroImageUrl].map(emailPhoto).find(Boolean) ?? null,
    footerNote: look.footerNote,
  }
}

export const DEFAULT_EMAIL_LOOK: EmailLook = emailLook({ companyName: '', ...DEFAULT_LOOK })
