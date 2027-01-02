// ============================================
// Asking for a review after the trip
// ============================================
// Two days after a trip ends the dashboard offers it; a person reads the
// message, changes it if they like, and sends it. Nothing goes by itself.
// Pure: the screen, the routes and the tests share it.

import { msg } from '@/lib/i18n/core'
import { escapeHtml } from '@/lib/html-escape'

export const ASK_AFTER_DAYS = 2
/** Later than this the dashboard stops offering; the booking page still can. */
export const OFFER_UNTIL_DAYS = 30

export interface ReviewBooking {
  status: string | null
  end_date: string
  quote_type: string | null
  partner_id: string | null
  review_requested_at: string | null
}

/** Why this customer cannot be asked now; null when they can. */
export function reviewProblem(b: ReviewBooking, today: string, reviewUrl: string | null): string | null {
  if (b.quote_type === 'b2b' || b.partner_id) return msg('This is a partner’s customer: the partner asks them.')
  if (b.status === 'cancelled') return msg('This booking was cancelled.')
  if (b.end_date >= today) return msg('The trip has not ended yet.')
  if (b.review_requested_at) return msg('This customer has already been asked.')
  if (!reviewUrl) return msg('Add your review link first, in Settings → Customer pages.')
  return null
}

interface Words { subject: (company: string) => string; body: (w: { name: string; company: string; trip: string; url: string }) => string }

const WORDS: Record<'en' | 'es' | 'fr' | 'ja', Words> = {
  en: {
    subject: c => (c ? `Thank you for travelling with ${c}` : 'Thank you for travelling with us'),
    body: w => `Dear ${w.name || 'traveller'},

Thank you for travelling with us${w.trip ? ` on “${w.trip}”` : ''}. We hope you are home safely, with good memories.

If you have two minutes, an honest review helps other travellers and our team:
${w.url}

If anything was not as you hoped, please reply to this message and tell us.

Warm regards,
${w.company}`,
  },
  es: {
    subject: c => (c ? `Gracias por viajar con ${c}` : 'Gracias por viajar con nosotros'),
    body: w => `Hola${w.name ? `, ${w.name}` : ''}:

Gracias por viajar con nosotros${w.trip ? ` en «${w.trip}»` : ''}. Esperamos que el regreso haya ido bien y que guarde buenos recuerdos.

Si tiene dos minutos, una opinión sincera ayuda a otros viajeros y a nuestro equipo:
${w.url}

Si algo no fue como esperaba, responda a este mensaje y cuéntenoslo.

Un cordial saludo,
${w.company}`,
  },
  fr: {
    subject: c => (c ? `Merci d’avoir voyagé avec ${c}` : 'Merci d’avoir voyagé avec nous'),
    body: w => `Bonjour${w.name ? ` ${w.name}` : ''},

Merci d’avoir voyagé avec nous${w.trip ? ` (« ${w.trip} »)` : ''}. Nous espérons que vous êtes bien rentrés, avec de beaux souvenirs.

Si vous avez deux minutes, un avis sincère aide d’autres voyageurs et notre équipe :
${w.url}

Si quelque chose n’a pas été à la hauteur de vos attentes, répondez à ce message et dites-le-nous.

Bien cordialement,
${w.company}`,
  },
  ja: {
    subject: c => (c ? `${c}をご利用いただきありがとうございました` : 'ご旅行いただきありがとうございました'),
    body: w => `${w.name ? `${w.name} 様` : 'お客様'}

このたびは${w.trip ? `「${w.trip}」に` : ''}ご参加いただき、誠にありがとうございました。無事にご帰宅され、良い思い出となっておりましたら幸いです。

よろしければ、率直なご感想を下記のページにお寄せください。ほかの旅行者の方と私たちの励みになります。
${w.url}

お気づきの点がございましたら、このメッセージにご返信ください。

${w.company}`,
  },
}

/** "Spanish", "es-ES" → es; a language we have no words for → English. */
export function reviewLanguage(preferred: string | null | undefined): keyof typeof WORDS {
  const p = (preferred ?? '').trim().toLowerCase()
  if (p === 'spanish' || /^es\b/.test(p)) return 'es'
  if (p === 'french' || /^fr\b/.test(p)) return 'fr'
  if (p === 'japanese' || /^ja\b/.test(p)) return 'ja'
  return 'en'
}

export function reviewMessage(w: { name: string | null; company: string; trip: string | null; url: string; language: string | null }): { subject: string; body: string } {
  const words = WORDS[reviewLanguage(w.language)]
  return {
    subject: words.subject(w.company),
    body: words.body({ name: w.name?.trim() ?? '', company: w.company, trip: w.trip?.trim() ?? '', url: w.url }).trim(),
  }
}

/** The email to send, or what is wrong with it. */
export function parseReviewEmail(body: { subject?: unknown; body?: unknown }, url: string): { subject: string; text: string } | { error: string } {
  const subject = typeof body.subject === 'string' ? body.subject.replace(/\s+/g, ' ').trim() : ''
  const text = typeof body.body === 'string' ? body.body.trim() : ''
  if (!subject || subject.length > 200) return { error: msg('Write a subject of up to 200 characters.') }
  if (!text || text.length > 5000) return { error: msg('Write a message of up to 5,000 characters.') }
  if (!text.includes(url)) return { error: msg('Keep the review link in the message.') }
  return { subject, text }
}

export function reviewEmailHtml(text: string, url: string): string {
  const link = escapeHtml(url)
  const paragraphs = text.split(/\n{2,}/).map(p =>
    `<p style="margin:0 0 16px">${escapeHtml(p).replaceAll(link, `<a href="${link}" style="color:#1d4ed8">${link}</a>`).replace(/\n/g, '<br>')}</p>`)
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#111827;line-height:1.5">${paragraphs.join('')}</div>`
}
