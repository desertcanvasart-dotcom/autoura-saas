import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { escapeHtml } from '@/lib/html-escape'
import { unfilledPlaceholders } from '@/lib/template-placeholders'
import { roleDenied } from '@/lib/api-role-gate'
import { rateLimitResponse } from '@/lib/rate-limit'
import { checkSharedRateLimit } from '@/lib/rate-limit-shared'

export async function POST(request: NextRequest) {
  try {
    // Require authentication and get tenant info
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }

    const { supabase, tenant_id } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }
    // Staff only: a viewer sends nothing.
    const denied = roleDenied(authResult.role, 'staff')
    if (denied) return denied
    const body = await request.json()
    const { 
      templateId, 
      channel, 
      clientId,      // Legacy - for clients
      recipientId,   // New - for any recipient
      recipientType, // New - 'client', 'hotel', 'cruise', 'transport', 'guide'
      recipient, 
      subject, 
      body: messageBody 
    } = body

    if (!messageBody || !recipient) {
      return NextResponse.json({ 
        success: false, 
        error: msg('Message body and recipient are required') 
      }, { status: 400 })
    }

    // A template field nobody filled would reach the customer as "{{trip_name}}".
    const unfilled = unfilledPlaceholders(typeof subject === 'string' ? subject : '', String(messageBody))
    if (unfilled.length) {
      return NextResponse.json({
        success: false,
        error: `Fill in ${unfilled.map(p => p.replace(/_/g, ' ')).join(', ')} before sending — the message still shows ${unfilled.map(p => `{{${p}}}`).join(' ')}`,
      }, { status: 400 })
    }

    // SMS goes out on the platform's own Twilio account and WhatsApp on the
    // company's number: with no ceiling, one account could send unlimited
    // texts of any content to any number (toll fraud, spam under our sender).
    // Counted in the database, so a deploy does not reset the allowance.
    if (channel === 'sms' || channel === 'whatsapp') {
      const person = await checkSharedRateLimit(authResult.user!.id, 'messaging')
      if (!person.success) return rateLimitResponse(person)
      if (tenant_id) {
        const company = await checkSharedRateLimit(tenant_id, 'messagingCompany')
        if (!company.success) return rateLimitResponse(company)
      }
    }
    if (String(messageBody).length > 4000) {
      return NextResponse.json({ success: false, error: msg('Message is too long') }, { status: 400 })
    }

    // Somebody who asked us to stop writing gets no offers or follow-ups by
    // email either (owner, 2026-12-27). A message about a trip they booked
    // still goes; only the sender knows which this is, so they are asked.
    if (channel === 'email' && tenant_id && body.about_their_trip !== true) {
      const known = (!recipientType || recipientType === 'client') && (recipientId || clientId)
      const stopped = supabase.from('clients').select('id').eq('tenant_id', tenant_id).eq('do_not_contact', true).limit(1)
      const { data: found, error: stopError } = await (known
        ? stopped.eq('id', known)
        // The email's own % and _ are literal.
        : stopped.ilike('email', String(recipient).trim().replace(/[\\%_]/g, '\\$&')))
      if (stopError) return NextResponse.json({ success: false, error: msg('Could not check whether this client asked us to stop writing. Nothing was sent.') }, { status: 500 })
      if (found?.length) {
        return NextResponse.json({
          success: false, code: 'asked_to_stop',
          error: msg('This client asked not to get offers or follow-ups. Send it only if it is about a trip they booked.'),
        }, { status: 409 })
      }
    }

    let result

    if (channel === 'email') {
      result = await sendEmail(recipient, subject, messageBody, authResult.user!.id, tenant_id, request.headers.get('cookie') || '', new URL(request.url).origin)
    } else if (channel === 'whatsapp') {
      result = await sendWhatsApp(
        recipient, messageBody, tenant_id,
        // A hotel, guide or colleague is not a customer: no chat is opened for them.
        !recipientType || recipientType === 'client' || recipientType === 'b2b_partner' ? 'save' : 'none',
      )
    } else if (channel === 'sms') {
      result = await sendSMS(recipient, messageBody)
    } else {
      return NextResponse.json({
        success: false,
        error: msg('Invalid channel')
      }, { status: 400 })
    }

    // Log the send - support both old and new fields
    const logEntry: any = {
      tenant_id, // ✅ Explicit tenant_id
      template_id: templateId,
      channel,
      recipient_email: channel === 'email' ? recipient : null,
      recipient_phone: (channel === 'whatsapp' || channel === 'sms') ? recipient : null,
      subject,
      body_preview: messageBody.substring(0, 500),
      status: result.success ? 'sent' : 'failed',
      error_message: result.error,
    }

    // Add recipient info based on type
    if (recipientType && recipientId) {
      logEntry.recipient_type = recipientType
      logEntry.recipient_id = recipientId
      
      // Also set client_id if it's a client (for backwards compatibility)
      if (recipientType === 'client') {
        logEntry.client_id = recipientId
      }
    } else if (clientId) {
      // Legacy support
      logEntry.client_id = clientId
      logEntry.recipient_type = 'client'
      logEntry.recipient_id = clientId
    }

    await supabase.from('template_send_log').insert(logEntry)

    // Update template usage count
    if (templateId) {
      // Fetch current template to get usage_count
      const { data: template } = await supabase
        .from('message_templates')
        .select('usage_count')
        .eq('id', templateId)
        .single()

      await supabase
        .from('message_templates')
        .update({ 
          usage_count: (template?.usage_count || 0) + 1,
          last_used_at: new Date().toISOString()
        })
        .eq('id', templateId)
    }

    if (!result.success) {
      return NextResponse.json({ 
        success: false, 
        error: result.error 
      }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      message: `Message sent via ${channel}` 
    })

  } catch (error) {
    console.error('Template send error:', error)
    return NextResponse.json({ 
      success: false, 
      error: msg('Internal server error') 
    }, { status: 500 })
  }
}

// ============================================
// EMAIL SENDING (via Gmail API)
// ============================================

/** A plain-text template as an HTML email body. */
function plainTextEmailHtml(text: string): string {
  return `<div style="white-space:pre-wrap;font-family:Arial,sans-serif;font-size:14px;line-height:1.6">${escapeHtml(text)}</div>`
}

async function sendEmail(to: string, subject: string, body: string, userId: string, tenantId: string | null, cookie: string, origin: string): Promise<{ success: boolean; error?: string }> {
  // The sender's mailbox in the company being worked in (migration 415).
  if (!tenantId) return { success: false, error: msg('No active company') }
  try {
    // Gmail tokens for the signed-in user.
    //
    // The previous comment here ("RLS filters to tenant's tokens only") was
    // wrong on both counts: migration 249 scopes gmail_tokens to the USER, not
    // the tenant, and this query carried no filter of its own — `.limit(1)`
    // over whatever RLS left visible. Read with the admin client (migration
    // 273) that would be an arbitrary row from any tenant, i.e. sending mail
    // from a stranger's mailbox, so the filter is explicit now.
    const { data: tokens } = await createAdminClient()
      .from('gmail_tokens')
      .select('access_token, refresh_token, email')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .maybeSingle()

    if (!tokens) {
      return {
        success: false,
        error: msg('Gmail not connected. Please connect your Gmail account in Settings.')
      }
    }

    // /api/gmail/send sends from the mailbox of `userId` and refuses a request
    // without one ("Missing required fields") — it was never passed, so every
    // template email failed. It sends HTML: the template's plain text is
    // escaped and its line breaks kept.
    const response = await fetch(new URL('/api/gmail/send', process.env.NEXT_PUBLIC_APP_URL || origin), {
      method: 'POST',
      signal: AbortSignal.timeout(60_000),
      headers: {
        'Content-Type': 'application/json',
        'x-cron-secret': process.env.CRON_SECRET || '',
        // The middleware demands a session for /api/gmail/send before the
        // handler (and its cron-secret branch) ever runs: without the
        // caller's own cookie every template email was answered 401.
        cookie,
      },
      body: JSON.stringify({
        userId,
        tenant_id: tenantId,
        to,
        subject,
        body: plainTextEmailHtml(body),
        body_text: body,
      }),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      return { success: false, error: error.error || error.message || msg('Failed to send email') }
    }

    return { success: true }

  } catch (error: any) {
    console.error('Email send error:', error)
    return { success: false, error: error.message || msg('Failed to send email') }
  }
}

// ============================================
// WHATSAPP SENDING (via active provider)
// ============================================

async function sendWhatsApp(to: string, body: string, tenantId: string | null | undefined, chat: 'save' | 'none'): Promise<{ success: boolean; error?: string }> {
  const result = await sendWhatsAppMessage({ to, body, tenantId: tenantId ?? null, chat })
  if (!result.success) {
    return { success: false, error: result.error || msg('Failed to send WhatsApp message') }
  }
  return { success: true }
}

// ============================================
// SMS SENDING (via Twilio)
// ============================================

async function sendSMS(to: string, body: string): Promise<{ success: boolean; error?: string }> {
  try {
    const accountSid = process.env.TWILIO_ACCOUNT_SID
    const authToken = process.env.TWILIO_AUTH_TOKEN
    const fromNumber = process.env.TWILIO_SMS_FROM || process.env.TWILIO_PHONE_NUMBER

    if (!accountSid || !authToken) {
      return {
        success: false,
        error: msg('SMS (Twilio) not configured. Please add Twilio credentials.')
      }
    }

    if (!fromNumber) {
      return {
        success: false,
        error: msg('SMS sender number not configured. Please set TWILIO_SMS_FROM or TWILIO_PHONE_NUMBER.')
      }
    }

    // Format phone number for SMS
    let formattedTo = to.replace(/\s+/g, '').replace(/[^\d+]/g, '')
    if (!formattedTo.startsWith('+')) {
      formattedTo = '+' + formattedTo
    }

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(15_000),
        headers: {
          'Authorization': 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          From: fromNumber,
          To: formattedTo,
          Body: body,
        }),
      }
    )

    if (!response.ok) {
      const error = await response.json()
      console.error('Twilio SMS error:', error)
      return {
        success: false,
        error: error.message || msg('Failed to send SMS')
      }
    }

    return { success: true }

  } catch (error: any) {
    console.error('SMS send error:', error)
    return { success: false, error: error.message || msg('Failed to send SMS') }
  }
}