import { msg } from '@/lib/i18n/core'
import { sendGuard } from '@/lib/send-guard'
import { formatMoney } from '@/lib/currency-totals'
import { NextRequest, NextResponse } from 'next/server'
import { previewResponse } from '@/lib/email/email-preview'
import { createAuthenticatedClient, requireAuth } from '@/lib/supabase-server'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import { emailIdentity, emailHeaderRow, emailFooterRow, emailSignOff } from '@/lib/email/letterhead-html'
import { daysOverdueOrNull, reminderBlocker } from '@/lib/invoice-dates'
import { escapeHtml } from '@/lib/html-escape'
import { gateRole } from '@/lib/api-role-gate'
import { bookingMessageWords, type ReminderKind } from '@/lib/customer-language/booking-message-words'
import { contractLanguage, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { documentLanguage } from '@/lib/customer-language/document-language-server'
import { LOCALES } from '@/lib/customer-language/locales'
import { moneyIn } from '@/lib/customer-language/money'
import { documentText } from '@/lib/customer-language/document-words'

// Reuse the email generation from the main route
function generateReminderEmail(invoice: any, reminderType: string, language: ContractLanguage = 'en'): { subject: string; html: string } {
  // The agency the invoice belongs to (joined as `tenant`), never a fixed brand.
  const R = bookingMessageWords(language)?.reminder
  const identity = emailIdentity(invoice.tenant)
  // The footer's licence and tax labels in the same language as the email.
  const company = R ? { ...identity, footerLabels: { license: documentText(language).w.licenseNo, tax: documentText(language).w.taxNo } } : identity
  // The currency's own decimals and separators: "JPY120000.00" was how a
  // yen balance read (JPY has no symbol of its own here).
  const balanceDue = R ? moneyIn(language)(invoice.balance_due, invoice.currency) : formatMoney(invoice.balance_due, invoice.currency)
  const totalAmount = R ? moneyIn(language)(invoice.total_amount, invoice.currency) : formatMoney(invoice.total_amount, invoice.currency)
  const dueDate = new Date(invoice.due_date).toLocaleDateString(LOCALES[language], { 
    day: 'numeric', month: 'long', year: 'numeric' 
  })
  
  // Callers check reminderBlocker first; never NaN or 1970 if one does not.
  const daysOverdue = daysOverdueOrNull(invoice.due_date) ?? 0
  
  let subject = `Payment Reminder: Invoice ${invoice.invoice_number}`
  let urgencyMessage = `This is a reminder about your outstanding invoice.`
  let urgencyColor = '#f59e0b'

  if (daysOverdue > 0) {
    subject = `Payment Overdue: Invoice ${invoice.invoice_number}`
    urgencyMessage = `Your payment is ${daysOverdue} days overdue. Please arrange payment as soon as possible.`
    urgencyColor = '#ef4444'
  }
  if (R) {
    const kind: ReminderKind = daysOverdue > 0 ? 'overdue' : 'generic'
    subject = R.subject(kind, invoice.invoice_number, daysOverdue)
    urgencyMessage = R.banner(kind, daysOverdue)
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #f3f4f6;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f3f4f6; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          
          <!-- Header: the agency (Settings → Organization) -->${emailHeaderRow(company)}
          
          <tr>
            <td style="background-color: ${urgencyColor}; padding: 15px 40px;">
              <p style="margin: 0; color: #ffffff; font-size: 14px; text-align: center; font-weight: 500;">
                ${urgencyMessage}
              </p>
            </td>
          </tr>
          
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 20px; color: #374151; font-size: 16px;">
                ${R ? R.dear(escapeHtml(invoice.client_name)) : `Dear ${escapeHtml(invoice.client_name)},`}
              </p>
              
              <p style="margin: 0 0 30px; color: #374151; font-size: 16px;">
                ${R ? R.regarding : 'We are writing regarding the following invoice:'}
              </p>
              
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; border-radius: 8px; margin-bottom: 30px;">
                <tr>
                  <td style="padding: 25px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding: 8px 0;"><span style="color: #6b7280; font-size: 14px;">${R ? R.invoiceNumber : 'Invoice Number:'}</span></td>
                        <td style="padding: 8px 0; text-align: right;"><span style="color: #111827; font-size: 14px; font-weight: 600;">${escapeHtml(invoice.invoice_number)}</span></td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;"><span style="color: #6b7280; font-size: 14px;">${R ? R.dueDate : 'Due Date:'}</span></td>
                        <td style="padding: 8px 0; text-align: right;"><span style="color: ${daysOverdue > 0 ? '#ef4444' : '#111827'}; font-size: 14px;">${dueDate}</span></td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;"><span style="color: #6b7280; font-size: 14px;">${R ? R.totalAmount : 'Total Amount:'}</span></td>
                        <td style="padding: 8px 0; text-align: right;"><span style="color: #111827; font-size: 14px;">${totalAmount}</span></td>
                      </tr>
                      <tr>
                        <td colspan="2" style="padding-top: 15px; border-top: 1px solid #e5e7eb;">
                          <table width="100%">
                            <tr>
                              <td style="padding-top: 10px;"><span style="color: #111827; font-size: 16px; font-weight: 600;">${R ? R.balanceDue : 'Balance Due:'}</span></td>
                              <td style="padding-top: 10px; text-align: right;"><span style="color: #ef4444; font-size: 20px; font-weight: 700;">${balanceDue}</span></td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              
              <p style="margin: 0 0 30px; color: #374151; font-size: 16px;">
                ${R ? R.pleaseArrange : 'Please arrange payment at your earliest convenience. If you have already made this payment, please disregard this reminder.'}
              </p>
              
              ${invoice.payment_instructions ? `
              <div style="background-color: #f0fdf4; border-left: 4px solid #22c55e; padding: 15px 20px; margin-bottom: 30px;">
                <p style="margin: 0 0 5px; color: #166534; font-size: 14px; font-weight: 600;">${R ? R.paymentInstructions : 'Payment Instructions'}</p>
                <p style="margin: 0; color: #15803d; font-size: 14px; white-space: pre-line;">${escapeHtml(invoice.payment_instructions)}</p>
              </div>
              ` : ''}
              
              <p style="margin: 30px 0 0; color: #374151; font-size: 16px;">
                ${emailSignOff(company, R ? 'Un cordial saludo' : undefined)}
              </p>
            </td>
          </tr>
          
          <!-- Footer: the agency's details -->${emailFooterRow(company, R ? R.note : 'This is a payment reminder.')}
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}

// POST: Send reminder for a specific invoice
async function handle(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
  preview: boolean,
) {
  // Staff only, and a per-person and per-company ceiling (lib/send-guard);
  // a preview sends nothing, so it does not count.
  const sendGate = preview ? null : await sendGuard('email')
  if (sendGate) return sendGate
  try {
    const roleGate = await gateRole('staff')
    if (roleGate) return roleGate
    // Authenticate user and get Supabase client
    const authResult = await requireAuth()

    if (authResult.error !== null) {
      return NextResponse.json({
        success: false,
        error: authResult.error
      }, { status: authResult.status })
    }

    const { supabase } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }
    const { id } = await params

    // Get invoice - RLS automatically filters by tenant
    const { data: invoice, error } = await supabase
      .from('invoices')
      // Tenant joined so the reminder is sent as the operator with replies
      // routed to them, rather than to the platform's verified domain.
      .select('*, tenant:tenants(company_name, contact_email, company_phone, company_website, logo_url, primary_color, tagline, company_address, license_number, tax_number, document_footer_text, email_domain, email_from_local, email_domain_status)')
      .eq('id', id)
      .single()

    if (error || !invoice) {
      return NextResponse.json(
        { success: false, error: msg('Invoice not found') },
        { status: 404 }
      )
    }

    if (!invoice.client_email) {
      return NextResponse.json(
        { success: false, error: msg('Invoice has no client email') },
        { status: 400 }
      )
    }

    if (Number(invoice.balance_due) <= 0) {
      return NextResponse.json(
        { success: false, error: msg('Invoice has no balance due') },
        { status: 400 }
      )
    }

    // A draft was never sent to the client; an invoice with no due date
    // would say "~20,700 days overdue, due 1 January 1970".
    const blocked = reminderBlocker(invoice)
    if (blocked) {
      return NextResponse.json({ success: false, error: blocked }, { status: 400 })
    }

    const language = contractLanguage(await documentLanguage(supabase, invoice.tenant_id, { clientId: invoice.client_id, itineraryId: invoice.itinerary_id }))
    const { subject, html } = generateReminderEmail(invoice, 'manual', language)
    if (preview) return previewResponse({ to: invoice.client_email, subject, html })

    // Send email via the shared mail helper
    const emailResult = await sendMail({
      to: invoice.client_email,
      subject,
      html,
      from: resolveSender(invoice.tenant, process.env.RESEND_FROM_EMAIL || '').from,
      ...(invoice.tenant?.contact_email ? { replyTo: invoice.tenant.contact_email } : {}),
    })

    if (!emailResult.success) {
      // Log failed attempt
      await supabase
        .from('invoice_reminders')
        .insert({
          tenant_id: invoice.tenant_id,
          invoice_id: id,
          reminder_type: 'manual',
          recipient_email: invoice.client_email,
          subject,
          status: 'failed',
          error_message: emailResult.error || 'Failed to send'
        })

      return NextResponse.json(
        { success: false, error: emailResult.error || msg('Failed to send email') },
        { status: 500 }
      )
    }

    // Update invoice
    const nextReminderDate = new Date()
    nextReminderDate.setDate(nextReminderDate.getDate() + 7)

    await supabase
      .from('invoices')
      .update({
        last_reminder_sent: new Date().toISOString(),
        reminder_count: (invoice.reminder_count || 0) + 1,
        next_reminder_date: nextReminderDate.toISOString().split('T')[0]
      })
      .eq('id', id)

    // Log reminder
    await supabase
      .from('invoice_reminders')
      .insert({
        tenant_id: invoice.tenant_id,
        invoice_id: id,
        reminder_type: 'manual',
        recipient_email: invoice.client_email,
        subject,
        status: 'sent'
      })

    return NextResponse.json({
      success: true,
      message: `Reminder sent to ${invoice.client_email}`,
      invoice_number: invoice.invoice_number
    })

  } catch (error: any) {
    console.error('Error sending reminder:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}

// GET: Get reminder history for an invoice
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Authenticate user
    const supabase = await createAuthenticatedClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({
        success: false,
        error: msg('Not authenticated')
      }, { status: 401 })
    }

    const { id } = await params

    // Query with RLS - automatically filters by tenant
    const { data: reminders, error } = await supabase
      .from('invoice_reminders')
      .select('*')
      .eq('invoice_id', id)
      .order('sent_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({
      success: true,
      reminders: reminders || []
    })

  } catch (error: any) {
    console.error('Error fetching reminders:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(request, ctx, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(request, ctx, true)
}
