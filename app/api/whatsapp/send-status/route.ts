import { msg } from '@/lib/i18n/core'
import { sendGuard } from '@/lib/send-guard'
import { NextRequest, NextResponse } from 'next/server'
import { loadSenderTenant } from '@/lib/sender-tenant'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { requireAuth } from '@/lib/supabase-server'
import { statusAfterMessage, type StatusMessage as BookingStatus } from '@/lib/whatsapp-status-after-message'
import { bookingMessageWords, labelColon } from '@/lib/customer-language/booking-message-words'
import { contractLanguage, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { documentLanguage } from '@/lib/customer-language/document-language-server'

function getStatusMessage(
  businessName: string,
  clientName: string,
  tourName: string,
  status: BookingStatus,
  notes?: string,
  language: ContractLanguage = 'en'
): string {
  const emoji = {
    confirmed: '✅',
    cancelled: '❌',
    pending_payment: '💳',
    paid: '✅',
    completed: '🎉'
  }[status]

  let message = businessName ? `${emoji} *${businessName}* ${emoji}\n\n` : ''
  const S = bookingMessageWords(language)?.status
  if (S) {
    const body = status === 'cancelled'
      ? `${S.body.cancelled(tourName)}\n\n${notes ? `${S.note}${labelColon(language)}${notes}\n\n` : ''}${S.body.rebook}`
      : status === 'completed' ? S.body.completed(tourName, businessName) : S.body[status](tourName)
    return `${message}${S.dear(clientName)}\n\n${body}\n\n${S.bestRegards},\n${S.team(businessName)}`
  }
  message += `Dear ${clientName},\n\n`

  switch (status) {
    case 'confirmed':
      message += `Great news! Your booking for *${tourName}* has been confirmed! 🎉\n\n`
      message += `We're excited to welcome you! Your guide will contact you 24 hours before your tour with pickup details.\n\n`
      message += `If you have any questions, feel free to reach out anytime.`
      break

    case 'cancelled':
      message += `Your booking for *${tourName}* has been cancelled as requested.\n\n`
      if (notes) {
        message += `Note: ${notes}\n\n`
      }
      message += `If you'd like to reschedule or book another tour, we're here to help!`
      break

    case 'pending_payment':
      message += `Your booking for *${tourName}* is confirmed! We're just waiting for your payment to finalize everything.\n\n`
      // Nothing is emailed by this message: it said the payment details had
      // been, whether or not anyone had sent them.
      message += `💳 We'll send you the payment details — just reply here if you need them again.\n\n`
      message += `Once payment is received, you're all set! 🎯`
      break

    case 'paid':
      message += `Thank you! We've received your payment for *${tourName}*. ✅\n\n`
      message += `Everything is confirmed and ready to go! Your guide will contact you 24 hours before your tour.\n\n`
      message += `Get ready for an amazing adventure! ✨`
      break

    case 'completed':
      message += `Thank you for choosing ${businessName || 'us'} for your *${tourName}*! 🎉\n\n`
      message += `We hope you had an incredible trip!\n\n`
      message += `We'd love to hear your feedback. If you enjoyed your tour, please consider leaving us a review!\n\n`
      message += `We hope to see you again soon! 🌟`
      break
  }

  message += `\n\nBest regards,\n${businessName ? businessName + ' Team' : 'Your travel team'}`
  return message
}

export async function POST(request: NextRequest) {
  // Staff only, and a per-person and per-company ceiling (lib/send-guard).
  const sendGate = await sendGuard('messaging')
  if (sendGate) return sendGate
  try {
    // Require authentication - sends WhatsApp messages (costs money)
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }

    const { supabase } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { itineraryId, status, notes } = body



    if (!itineraryId) {
      return NextResponse.json(
        { success: false, error: 'Itinerary ID is required' },
        { status: 400 }
      )
    }

    if (!status) {
      return NextResponse.json(
        { success: false, error: 'Status is required' },
        { status: 400 }
      )
    }

    const validStatuses: BookingStatus[] = ['confirmed', 'cancelled', 'pending_payment', 'paid', 'completed']
    if (!validStatuses.includes(status as BookingStatus)) {
      return NextResponse.json(
        { success: false, error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` },
        { status: 400 }
      )
    }

    // Get itinerary
    const { data: itinerary, error: dbError } = await supabase
      .from('itineraries')
      .select('*')
      .eq('id', itineraryId)
      .single()

    if (dbError || !itinerary) {
      console.error('❌ Database error:', dbError)
      return NextResponse.json(
        { success: false, error: msg('Itinerary not found') },
        { status: 404 }
      )
    }

    if (!itinerary.client_phone) {
      return NextResponse.json(
        { success: false, error: msg('Client phone number not found in itinerary') },
        { status: 400 }
      )
    }

    // Build message
    const senderTenant = await loadSenderTenant(authResult.tenant_id)
    const language = contractLanguage(await documentLanguage(supabase, authResult.tenant_id, { clientId: itinerary.client_id, itineraryId }))
    const message = getStatusMessage(
      senderTenant?.company_name || '',
      itinerary.client_name || (bookingMessageWords(language)?.status.valuedClient ?? 'Valued Client'),
      itinerary.trip_name || (bookingMessageWords(language)?.status.yourTrip ?? 'your trip'),
      status as BookingStatus,
      notes,
      language
    )



    // Send via WhatsApp
    const result = await sendWhatsAppMessage({
      chat: 'save',
      // A local number takes this tenant's country code (lib/whatsapp).
      tenantId: authResult.tenant_id,
      to: itinerary.client_phone,
      body: message
    })

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.code ? 409 : 500 }
      )
    }

    // The trip's status moves only where the message says it has: a draft or
    // sent trip is confirmed, a trip is completed or cancelled. Every message
    // used to write itself into itineraries.status: the "payment reminder"
    // turned a confirmed trip into 'pending_payment' and "paid" into 'paid' —
    // statuses no trip list or report counts, so it dropped out of them.
    const next = statusAfterMessage(itinerary.status, status as BookingStatus)
    if (next) {
      await supabase
        .from('itineraries')
        .update({ status: next, updated_at: new Date().toISOString() })
        .eq('id', itineraryId)
    }



    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      message: 'Status update sent successfully via WhatsApp'
    })

  } catch (error: any) {
    console.error('❌ Error:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}