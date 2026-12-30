// ============================================
// The itinerary email, for a trip with no client quote (server)
// ============================================

import { escapeHtml } from '@/lib/html-escape'
import { sayer, type TripWording } from '@/lib/itineraries/wording'
import type { EmailSignerInfo } from '@/lib/communication-utils'

export function generateEmailTemplate(
  clientName: string,
  itineraryCode: string,
  tripName: string,
  /** Already formatted for its currency ("$3,000.00", "¥450,000"). */
  totalPrice: string,
  signer: EmailSignerInfo = {},
  /** Settings → Organization → deposit; omitted = no deposit sentence. */
  depositPercent?: number | null,
  /** The customer's language; English without one. */
  wording?: TripWording | null
): string {
  const { phrase } = sayer(wording)
  // Every value is the operator's or the client's text: escaped. The template
  // named one company's destination and brand for every tenant ("Your Egypt
  // Adventure Awaits!", "A 30% deposit secures your adventure!",
  // "© Travel2Egypt.org") and printed the client's name as raw HTML.
  const e = escapeHtml
  const company = signer.company?.trim() || ''
  const deposit = typeof depositPercent === 'number' && Number.isFinite(depositPercent) && depositPercent > 0
    ? phrase('A {n}% deposit confirms your booking.', { n: depositPercent })
    : ''
  return `
<html>
<head>
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #333;
    }
    .header {
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      color: white;
      padding: 30px;
      text-align: center;
      border-radius: 8px 8px 0 0;
    }
    .content {
      padding: 30px;
      background: #ffffff;
    }
    .highlight {
      background: #eff6ff;
      padding: 20px;
      border-left: 4px solid #2563eb;
      margin: 20px 0;
      border-radius: 4px;
    }
    .signature {
      margin-top: 20px;
      padding-top: 20px;
      border-top: 2px solid #e5e7eb;
    }
    .footer {
      background: #f9fafb;
      padding: 25px;
      text-align: center;
      border-radius: 0 0 8px 8px;
      border-top: 2px solid #e5e7eb;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1 style="margin: 0;">${company ? e(phrase('Your itinerary from {company}', { company })) : phrase('Your itinerary')}</h1>
    <p style="margin: 10px 0 0 0; opacity: 0.9;">${e(phrase('Itinerary & quote'))}</p>
  </div>

  <div class="content">
    <p>${phrase('Dear {name},', { name: `<strong>${e(clientName)}</strong>` })}</p>

    <p>${phrase("Thank you for your interest. We're pleased to send you your personalised itinerary.")}</p>

    <div class="highlight">
      <h3 style="margin-top: 0; color: #2563eb;">${phrase('Your trip')}</h3>
      <p><strong>${phrase('Quote reference:')}</strong> ${e(itineraryCode)}</p>
      <p><strong>${phrase('Tour:')}</strong> ${e(tripName)}</p>
      <p><strong>${phrase('Total:')}</strong> ${e(totalPrice)}</p>
    </div>

    <p>${phrase('Your itinerary is attached as a PDF, with the day-by-day programme and the price.')}</p>

    <p><strong>${phrase('Ready to book?')}</strong> ${phrase("Reply to this email or contact us and we'll take care of the rest.")}${deposit ? ` ${deposit}` : ''}</p>

    <div class="signature">
      ${company ? `<p style="margin: 5px 0;"><strong>${e(company)}</strong></p>` : ''}
      ${signer.email ? `<p style="margin: 5px 0;">✉️ ${e(signer.email)}</p>` : ''}
      ${signer.phone ? `<p style="margin: 5px 0;">📞 ${e(signer.phone)}</p>` : ''}
      ${signer.website ? `<p style="margin: 5px 0;">🌍 ${e(signer.website)}</p>` : ''}
    </div>
  </div>

  ${company ? `<div class="footer">
    <p style="color: #9ca3af; font-size: 12px; margin: 0;">© ${new Date().getFullYear()} ${e(company)}</p>
  </div>` : ''}
</body>
</html>
  `.trim()
}
