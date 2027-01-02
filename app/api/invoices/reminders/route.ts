import { msg } from '@/lib/i18n/core'
import { sendGuard } from '@/lib/send-guard'
import { bookingMessageWords, type ReminderKind } from '@/lib/customer-language/booking-message-words'
import { contractLanguage, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { documentLanguage } from '@/lib/customer-language/document-language-server'
import { LOCALES } from '@/lib/customer-language/locales'
import { moneyIn } from '@/lib/customer-language/money'
import { documentText } from '@/lib/customer-language/document-words'
import { formatMoney } from '@/lib/currency-totals'
import { NextRequest, NextResponse } from 'next/server'
import { daysOverdueOn, daysOverdueOrNull, isFirstReminderDue, REMINDABLE_INVOICE_STATUSES } from '@/lib/invoice-dates'
import { escapeHtml } from '@/lib/html-escape'
import { requireAuth } from '@/lib/supabase-server'
import { tenantToday } from '@/lib/tenant-today'
import { sendMail } from '@/lib/email-send'
import { previewResponse, type PreviewedEmail } from '@/lib/email/email-preview'
import { resolveSender } from '@/lib/tenant-email-domain'
import { emailIdentity, emailHeaderRow, emailFooterRow, emailSignOff } from '@/lib/email/letterhead-html'
import { gateRole } from '@/lib/api-role-gate'
import { recentReminderSentAt, nextReminderAfter } from '@/lib/invoice-reminder-guard'

// Sends a reminder email directly via the shared mail helper.
async function sendReminderEmail(params: {
  to: string
  subject: string
  html: string
  invoiceNumber: string
  /** The operator this invoice belongs to — replies must reach them, not the platform. */
  from?: string
  replyTo?: string
}): Promise<{ success: boolean; error?: string }> {
  const result = await sendMail({
    to: params.to,
    subject: params.subject,
    html: params.html,
    ...(params.from ? { from: params.from } : {}),
    ...(params.replyTo ? { replyTo: params.replyTo } : {}),
  })
  return { success: result.success, error: result.error }
}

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
  // Callers skip invoices with no due date, but this renderer must not be the
  // thing that trusts it: "Invalid Date" and "NaN days overdue" in a payment
  // demand is worse than any missing line.
  const parsedDue = invoice.due_date ? new Date(invoice.due_date) : null
  const dueDate = parsedDue && Number.isFinite(parsedDue.getTime())
    ? parsedDue.toLocaleDateString(LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })
    : R ? R.onReceipt : 'on receipt'

  const daysOverdue = daysOverdueOrNull(invoice.due_date) ?? 0
  
  let subject: string
  let urgencyMessage: string
  let urgencyColor: string

  switch (reminderType) {
    case 'before_due_7':
      subject = `Upcoming Payment Due: Invoice ${invoice.invoice_number}`
      urgencyMessage = `This is a friendly reminder that your invoice is due in 7 days.`
      urgencyColor = '#3b82f6' // blue
      break
    case 'before_due_3':
      subject = `Payment Reminder: Invoice ${invoice.invoice_number} due in 3 days`
      urgencyMessage = `Your invoice payment is due in 3 days.`
      urgencyColor = '#f59e0b' // amber
      break
    case 'on_due':
      subject = `Payment Due Today: Invoice ${invoice.invoice_number}`
      urgencyMessage = `Your invoice payment is due today.`
      urgencyColor = '#f59e0b' // amber
      break
    case 'overdue_7':
      subject = `Payment Overdue: Invoice ${invoice.invoice_number}`
      urgencyMessage = `Your payment is now ${daysOverdue} days overdue. Please arrange payment as soon as possible.`
      urgencyColor = '#ef4444' // red
      break
    case 'overdue_14':
      subject = `Second Notice: Invoice ${invoice.invoice_number} is overdue`
      urgencyMessage = `Your payment is now ${daysOverdue} days overdue. This is your second reminder.`
      urgencyColor = '#ef4444' // red
      break
    case 'overdue_30':
      subject = `Final Notice: Invoice ${invoice.invoice_number} - Immediate Payment Required`
      urgencyMessage = `Your payment is now ${daysOverdue} days overdue. This is your final notice before further action may be taken.`
      urgencyColor = '#dc2626' // dark red
      break
    default:
      subject = `Payment Reminder: Invoice ${invoice.invoice_number}`
      urgencyMessage = `This is a reminder about your outstanding invoice.`
      urgencyColor = '#6b7280' // gray
  }
  if (R) {
    const kind = ({ before_due_7: 'upcoming', before_due_3: 'upcoming', on_due: 'due', overdue_7: 'overdue', overdue_14: 'second', overdue_30: 'final' } as Record<string, ReminderKind>)[reminderType] ?? 'generic'
    // The same day counts the English banners state.
    const days = reminderType === 'before_due_7' ? 7 : reminderType === 'before_due_3' ? 3 : reminderType === 'on_due' ? 0 : daysOverdue
    subject = R.subject(kind, invoice.invoice_number, days)
    urgencyMessage = R.banner(kind, days)
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f3f4f6; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          
          <!-- Header: the agency (Settings → Organization) -->${emailHeaderRow(company)}
          
          <!-- Urgency Banner -->
          <tr>
            <td style="background-color: ${urgencyColor}; padding: 15px 40px;">
              <p style="margin: 0; color: #ffffff; font-size: 14px; text-align: center; font-weight: 500;">
                ${urgencyMessage}
              </p>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 20px; color: #374151; font-size: 16px; line-height: 1.6;">
                ${R ? R.dear(escapeHtml(invoice.client_name)) : `Dear ${escapeHtml(invoice.client_name)},`}
              </p>
              
              <p style="margin: 0 0 30px; color: #374151; font-size: 16px; line-height: 1.6;">
                ${R ? R.regarding : 'We are writing regarding the following invoice:'}
              </p>
              
              <!-- Invoice Details Box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; border-radius: 8px; margin-bottom: 30px;">
                <tr>
                  <td style="padding: 25px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: #6b7280; font-size: 14px;">${R ? R.invoiceNumber : 'Invoice Number:'}</span>
                        </td>
                        <td style="padding: 8px 0; text-align: right;">
                          <span style="color: #111827; font-size: 14px; font-weight: 600;">${escapeHtml(invoice.invoice_number)}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: #6b7280; font-size: 14px;">${R ? R.invoiceDate : 'Invoice Date:'}</span>
                        </td>
                        <td style="padding: 8px 0; text-align: right;">
                          <span style="color: #111827; font-size: 14px;">${new Date(invoice.issue_date).toLocaleDateString(LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: #6b7280; font-size: 14px;">${R ? R.dueDate : 'Due Date:'}</span>
                        </td>
                        <td style="padding: 8px 0; text-align: right;">
                          <span style="color: ${daysOverdue > 0 ? '#ef4444' : '#111827'}; font-size: 14px; font-weight: ${daysOverdue > 0 ? '600' : '400'};">${dueDate}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: #6b7280; font-size: 14px;">${R ? R.totalAmount : 'Total Amount:'}</span>
                        </td>
                        <td style="padding: 8px 0; text-align: right;">
                          <span style="color: #111827; font-size: 14px;">${totalAmount}</span>
                        </td>
                      </tr>
                      <tr>
                        <td colspan="2" style="padding-top: 15px; border-top: 1px solid #e5e7eb; margin-top: 10px;">
                          <table width="100%">
                            <tr>
                              <td style="padding-top: 10px;">
                                <span style="color: #111827; font-size: 16px; font-weight: 600;">${R ? R.balanceDue : 'Balance Due:'}</span>
                              </td>
                              <td style="padding-top: 10px; text-align: right;">
                                <span style="color: #ef4444; font-size: 20px; font-weight: 700;">${balanceDue}</span>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              
              <p style="margin: 0 0 30px; color: #374151; font-size: 16px; line-height: 1.6;">
                ${R ? R.pleaseArrange : 'Please arrange payment at your earliest convenience. If you have already made this payment, please disregard this reminder.'}
              </p>
              
              <!-- Payment Instructions -->
              ${invoice.payment_instructions ? `
              <div style="background-color: #f0fdf4; border-left: 4px solid #22c55e; padding: 15px 20px; margin-bottom: 30px; border-radius: 0 8px 8px 0;">
                <p style="margin: 0 0 5px; color: #166534; font-size: 14px; font-weight: 600;">${R ? R.paymentInstructions : 'Payment Instructions'}</p>
                <p style="margin: 0; color: #15803d; font-size: 14px; line-height: 1.5; white-space: pre-line;">${escapeHtml(invoice.payment_instructions)}</p>
              </div>
              ` : ''}
              
              <p style="margin: 0 0 10px; color: #374151; font-size: 16px; line-height: 1.6;">
                ${R ? R.questions : "If you have any questions about this invoice, please don't hesitate to contact us."}
              </p>
              
              <p style="margin: 30px 0 0; color: #374151; font-size: 16px; line-height: 1.6;">
                ${emailSignOff(company, R ? 'Un cordial saludo' : undefined)}
              </p>
            </td>
          </tr>
          
          <!-- Footer: the agency's details -->${emailFooterRow(company, R ? R.automatedNote : 'This is an automated payment reminder.')}
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}

// GET: Fetch invoices due for reminders (preview)
export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const authResult = await requireAuth()
    if (authResult.error !== null || !authResult.supabase) {
      return NextResponse.json({
        success: false,
        error: authResult.error || msg('Not authenticated')
      }, { status: authResult.status || 401 })
    }
    const { supabase, tenant_id } = authResult

    const { searchParams } = new URL(request.url)
    const preview = searchParams.get('preview') === 'true'

    // Get invoices that need reminders - RLS automatically filters by tenant.
    // "Today" in the company's timezone (lib/tenant-today), not the server's.
    const today = await tenantToday(supabase, tenant_id)

    const { data: invoices, error } = await supabase
      .from('invoices')
      // Tenant joined so the reminder is sent as the operator with replies
      // routed to them, rather than to the platform's verified domain.
      .select('*, tenant:tenants(company_name, contact_email, company_phone, company_website, logo_url, primary_color, tagline, company_address, license_number, tax_number, document_footer_text, email_domain, email_from_local, email_domain_status)')
      .in('status', [...REMINDABLE_INVOICE_STATUSES])
      .not('due_date', 'is', null)
      .gt('balance_due', 0)
      // Paused invoices are listed too, marked: this list is the only place a
      // paused reminder can be resumed, and it used to leave them out. Sending
      // (POST, the daily job) still skips them.
      .or(`next_reminder_date.lte.${today},next_reminder_date.is.null,reminder_paused.eq.true`)
      .not('client_email', 'is', null)
      .order('due_date', { ascending: true })

    if (error) throw error

    // Categorize by reminder type
    const reminders = (invoices || []).map((invoice: any) => {
      const dueDate = new Date(invoice.due_date)
      const daysUntilDue = Math.floor((dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      
      let reminderType: string
      if (daysUntilDue > 5) reminderType = 'before_due_7'
      else if (daysUntilDue > 1) reminderType = 'before_due_3'
      else if (daysUntilDue >= 0) reminderType = 'on_due'
      else if (daysUntilDue >= -7) reminderType = 'overdue_7'
      else if (daysUntilDue >= -14) reminderType = 'overdue_14'
      else reminderType = 'overdue_30'

      return {
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
        client_name: invoice.client_name,
        client_email: invoice.client_email,
        balance_due: invoice.balance_due,
        currency: invoice.currency,
        due_date: invoice.due_date,
        days_until_due: daysUntilDue,
        reminder_type: reminderType,
        reminder_count: invoice.reminder_count || 0,
        last_reminder_sent: invoice.last_reminder_sent,
        reminder_paused: invoice.reminder_paused === true
      }
    })

    return NextResponse.json({
      success: true,
      count: reminders.length,
      reminders,
      preview
    })

  } catch (error: any) {
    console.error('Error fetching reminders:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}

// POST: Process and send reminders
async function handle(request: NextRequest, preview: boolean) {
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

    const { supabase, tenant_id } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }
    const body = await request.json()
    const { invoiceIds, sendAll = false } = body

    // Get invoices to process - RLS automatically filters by tenant
    let query = supabase
      .from('invoices')
      // Tenant joined so the reminder is sent as the operator with replies
      // routed to them, rather than to the platform's verified domain.
      .select('*, tenant:tenants(company_name, contact_email, company_phone, company_website, logo_url, primary_color, tagline, company_address, license_number, tax_number, document_footer_text, email_domain, email_from_local, email_domain_status)')
      .in('status', [...REMINDABLE_INVOICE_STATUSES])
      .not('due_date', 'is', null)
      .gt('balance_due', 0)
      .eq('reminder_paused', false)
      .not('client_email', 'is', null)

    if (invoiceIds && invoiceIds.length > 0) {
      query = query.in('id', invoiceIds)
    } else if (sendAll) {
      const today = await tenantToday(supabase, tenant_id)
      query = query.or(`next_reminder_date.lte.${today},next_reminder_date.is.null`)
    } else {
      return NextResponse.json(
        { success: false, error: 'Provide invoiceIds or set sendAll=true' },
        { status: 400 }
      )
    }

    const { data: invoices, error } = await query

    if (error) throw error

    if (!invoices || invoices.length === 0) {
      if (preview) return previewResponse()
      return NextResponse.json({
        success: true,
        message: 'No invoices to process',
        sent: 0,
        failed: 0
      })
    }

    const results = {
      sent: 0,
      failed: 0,
      skipped: 0,
      details: [] as any[]
    }
    // The company's calendar day, not the server's UTC one: at 10:00 UTC an
    // invoice due tomorrow in Tokyo read "Payment Due Today".
    const companyToday = await tenantToday(supabase, tenant_id)

    const previews: PreviewedEmail[] = []
    for (const invoice of invoices) {
      // The query filters client_email IS NOT NULL, but keep a row-level
      // guard so a null can never reach the send path.
      const clientEmail = invoice.client_email
      if (!clientEmail) {
        results.skipped++
        continue
      }

      // No due date => NaN => every branch below false => 'overdue_30',
      // i.e. a Final Notice for an invoice that was never even due.
      const overdue = daysOverdueOn(invoice.due_date, companyToday)
      if (overdue === null) {
        results.skipped++
        continue
      }
      // "Send all due" follows the automatic rule, as the cron does: the first
      // reminder goes a week before the due date, not the moment an invoice
      // is raised (one due in 60 days was told "due in 7 days", then weekly).
      if (sendAll && !(invoiceIds && invoiceIds.length > 0) && !isFirstReminderDue(invoice.next_reminder_date, overdue)) {
        results.skipped++
        continue
      }
      const daysUntilDue = -overdue

      let reminderType: string
      if (daysUntilDue > 5) reminderType = 'before_due_7'
      else if (daysUntilDue > 1) reminderType = 'before_due_3'
      else if (daysUntilDue >= 0) reminderType = 'on_due'
      else if (daysUntilDue >= -7) reminderType = 'overdue_7'
      else if (daysUntilDue >= -14) reminderType = 'overdue_14'
      else reminderType = 'overdue_30'

      // "Send all due" is the automatic rule run by hand: an invoice already
      // reminded this week (its next date failed to save) is not sent a second
      // demand. Invoices picked one by one are sent as asked.
      if (sendAll && !(invoiceIds && invoiceIds.length > 0)) {
        const recent = await recentReminderSentAt(supabase, invoice.id)
        if (recent) {
          if (preview) continue
          await supabase.from('invoices').update({ next_reminder_date: nextReminderAfter(recent) }).eq('id', invoice.id)
          results.skipped++
          continue
        }
      }

      const language = contractLanguage(await documentLanguage(supabase, invoice.tenant_id, { clientId: invoice.client_id, itineraryId: invoice.itinerary_id }))
      const { subject, html } = generateReminderEmail(invoice, reminderType, language)
      if (preview) {
        previews.push({ to: clientEmail, subject, html })
        continue
      }

      // Send email
      const emailResult = await sendReminderEmail({
        to: clientEmail,
        subject,
        html,
        invoiceNumber: invoice.invoice_number,
        from: resolveSender(invoice.tenant, process.env.RESEND_FROM_EMAIL || '').from,
        replyTo: invoice.tenant?.contact_email ?? undefined,
      })

      if (emailResult.success) {
        // Update invoice
        const nextReminderDate = new Date()
        nextReminderDate.setDate(nextReminderDate.getDate() + 7) // Next reminder in 7 days

        const { error: dateError } = await supabase
          .from('invoices')
          .update({
            last_reminder_sent: new Date().toISOString(),
            reminder_count: (invoice.reminder_count || 0) + 1,
            next_reminder_date: nextReminderDate.toISOString().split('T')[0]
          })
          .eq('id', invoice.id)
        if (dateError) console.error('reminder sent but next date not saved:', invoice.id, dateError.message)

        // Log reminder
        await supabase
          .from('invoice_reminders')
          .insert({
            tenant_id,
            invoice_id: invoice.id,
            reminder_type: reminderType,
            recipient_email: clientEmail,
            subject,
            status: 'sent'
          })

        results.sent++
        results.details.push({
          invoice_id: invoice.id,
          invoice_number: invoice.invoice_number,
          client_email: clientEmail,
          status: 'sent',
          reminder_type: reminderType
        })
      } else {
        // Log failed reminder
        await supabase
          .from('invoice_reminders')
          .insert({
            tenant_id,
            invoice_id: invoice.id,
            reminder_type: reminderType,
            recipient_email: clientEmail,
            subject,
            status: 'failed',
            error_message: emailResult.error
          })

        results.failed++
        results.details.push({
          invoice_id: invoice.id,
          invoice_number: invoice.invoice_number,
          client_email: clientEmail,
          status: 'failed',
          error: emailResult.error
        })
      }
    }

    if (preview) return previewResponse(...previews)
    return NextResponse.json({
      success: true,
      message: `Processed ${invoices.length} invoices`,
      ...results
    })

  } catch (error: any) {
    console.error('Error processing reminders:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  return handle(request, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(request: NextRequest) {
  return handle(request, true)
}
