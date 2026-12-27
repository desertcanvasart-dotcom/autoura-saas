import { NextResponse } from 'next/server'
import { whatsAppProviderStatus } from '@/lib/whatsapp'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { connectionForTenant, connectionToken } from '@/lib/whatsapp-connection'
import { providerForNumber, sharedWhatsAppNumber, toWhatsAppE164, whatsAppSenderDecision } from '@/lib/whatsapp-tenant'

export async function GET() {
  try {
    const auth = await requireAuth()
    if (auth.error !== null) {
      return NextResponse.json({ configured: false, error: auth.error }, { status: auth.status })
    }
    // Its own WhatsApp account (migration 552): the platform's settings say
    // nothing about it.
    const connection = await connectionForTenant(auth.tenant_id)
    if (connection) {
      let working = true
      try { connectionToken(connection) } catch { working = false }
      return NextResponse.json({
        configured: working,
        provider: 'meta',
        has_credentials: working,
        has_number: true,
        whatsapp_number: connection.number,
        own_number: true,
        own_account: true,
        business_name: process.env.BUSINESS_NAME || '',
        business_whatsapp: process.env.BUSINESS_WHATSAPP || '',
        features: {
          auto_send: process.env.ENABLE_WHATSAPP_AUTO_SEND === 'true',
          status_updates: process.env.ENABLE_WHATSAPP_STATUS_UPDATES === 'true',
        },
      })
    }
    // The number a send really goes from: its own, the shared one only for a
    // company still on it (migration 549), or none.
    const sender = await whatsAppSenderDecision(createAdminClient() as never, auth.tenant_id)
    if (sender.from === null && sender.reason === 'lookup_failed') throw new Error('sender lookup failed')
    if (sender.from === null && sender.reason === 'no_number') {
      return NextResponse.json({
        configured: false,
        no_number: true,
        provider: 'twilio',
        has_credentials: false,
        has_number: false,
        whatsapp_number: '',
        own_number: false,
        features: { auto_send: false, status_updates: false },
      })
    }
    const ownNumber = sender.from !== null && sender.own ? toWhatsAppE164(sender.from) : null
    const { provider, configured } = whatsAppProviderStatus(providerForNumber(ownNumber ?? sharedWhatsAppNumber()))

    let hasCredentials: boolean
    let hasNumber: boolean
    let phoneNumber = ''

    if (provider === 'meta') {
      hasCredentials = !!process.env.META_WHATSAPP_ACCESS_TOKEN
      hasNumber = !!process.env.META_WHATSAPP_PHONE_NUMBER_ID
      // Cloud API config carries the phone number ID, not the display number.
      phoneNumber = process.env.BUSINESS_WHATSAPP || ''
    } else {
      const accountSid = process.env.TWILIO_ACCOUNT_SID
      const authToken = process.env.TWILIO_AUTH_TOKEN
      const apiKey = process.env.TWILIO_API_KEY
      const apiSecret = process.env.TWILIO_API_SECRET
      const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM || process.env.TWILIO_WHATSAPP_NUMBER

      hasCredentials = !!(accountSid && (authToken || (apiKey && apiSecret)))
      hasNumber = !!whatsappFrom
      phoneNumber = whatsappFrom?.replace('whatsapp:', '') || ''
    }

    const sendingFrom = ownNumber ?? sharedWhatsAppNumber() ?? phoneNumber

    return NextResponse.json({
      configured,
      provider,
      has_credentials: hasCredentials,
      has_number: hasNumber || !!ownNumber,
      whatsapp_number: sendingFrom,
      // true = the company's own number; false = the shared platform number.
      own_number: !!ownNumber,
      business_name: process.env.BUSINESS_NAME || '',
      business_whatsapp: process.env.BUSINESS_WHATSAPP || '',
      features: {
        auto_send: process.env.ENABLE_WHATSAPP_AUTO_SEND === 'true',
        status_updates: process.env.ENABLE_WHATSAPP_STATUS_UPDATES === 'true',
      },
    })
  } catch (error) {
    console.error('WhatsApp status check error:', error)
    return NextResponse.json({
      configured: false,
      provider: 'twilio',
      has_credentials: false,
      has_number: false,
      whatsapp_number: '',
      features: { auto_send: false, status_updates: false },
    })
  }
}
