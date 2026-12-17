import { openToken } from '@/lib/token-crypto'
import { encodeEmailHeader } from '@/lib/email/mime-header'
import { google } from '@/lib/google'
import { messageBodies, messageAttachments, missingBodyParts } from './email/message-body'

// A FRESH OAuth2 client per call — never a shared module-level singleton.
// setCredentials() mutates the client, so a shared instance lets concurrent
// requests for different users clobber each other's tokens between
// setCredentials() and the actual API call (cross-user token leak).
export function createOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  )
}

/**
 * Remove CR/LF (and stray control chars) from a value destined for a MIME
 * header. Prevents header/Bcc injection via a crafted recipient or subject.
 */
function sanitizeHeaderValue(value: string): string {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim()
}

// Scopes for Gmail access
export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/userinfo.email',
]

// Generate OAuth URL for user consent
export function getAuthUrl(state?: string) {
  return createOAuthClient().generateAuthUrl({
    access_type: 'offline',
    scope: GMAIL_SCOPES,
    prompt: 'consent',
    state: state || '',
  })
}

// Exchange authorization code for tokens
export async function getTokensFromCode(code: string) {
  const { tokens } = await createOAuthClient().getToken(code)
  return tokens
}

// Refresh access token using refresh token
export async function refreshAccessToken(refreshToken: string) {
  const client = createOAuthClient()
  client.setCredentials({ refresh_token: openToken(refreshToken) })
  const { credentials } = await client.refreshAccessToken()
  return credentials
}

// Get Gmail client with tokens
export function getGmailClient(accessToken: string, refreshToken: string) {
  const client = createOAuthClient()
  client.setCredentials({
    access_token: openToken(accessToken),
    refresh_token: openToken(refreshToken),
  })
  return google.gmail({ version: 'v1', auth: client })
}

// Get user's email address
export async function getUserEmail(accessToken: string) {
  const client = createOAuthClient()
  client.setCredentials({ access_token: openToken(accessToken) })
  const oauth2 = google.oauth2({ version: 'v2', auth: client })
  const { data } = await oauth2.userinfo.get()
  return data.email
}

/**
 * A long body arrives without its content: Gmail gives an attachment id to
 * fetch it by. Fetched here and put back in place, so the email does not read
 * as empty. Best-effort: a part that cannot be fetched stays empty.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fillMissingBodies(gmail: any, message: any): Promise<void> {
  if (!message?.id) return
  for (const part of missingBodyParts(message.payload)) {
    try {
      const { data } = await gmail.users.messages.attachments.get({
        userId: 'me', messageId: message.id, id: part.body!.attachmentId,
      })
      if (data?.data) part.body!.data = data.data
    } catch (err) {
      console.error('Email body could not be fetched:', (err as Error)?.message || err)
    }
  }
}

// Fetch emails from inbox
export async function fetchEmails(
  accessToken: string,
  refreshToken: string,
  options: { maxResults?: number; query?: string; pageToken?: string; labelIds?: string[] } = {}
) {
  const gmail = getGmailClient(accessToken, refreshToken)
  const { maxResults = 20, query = '', pageToken, labelIds } = options

  const response = await gmail.users.messages.list({
    userId: 'me',
    maxResults,
    q: query,
    pageToken,
    ...(labelIds?.length ? { labelIds } : {}),
  })

  const messages = response.data.messages || []
  const nextPageToken = response.data.nextPageToken

  // Each message in full, a few at a time. One that fails (deleted between
  // the listing and now, or Gmail briefly refusing) is left out: it used to
  // fail the whole list, and the inbox showed an error instead of the mail.
  const fullMessages: ReturnType<typeof parseEmailMessage>[] = []
  const BATCH = 10
  for (let i = 0; i < messages.length; i += BATCH) {
    const settled = await Promise.allSettled(
      messages.slice(i, i + BATCH).map(async (msg) => {
        const detail = await gmail.users.messages.get({ userId: 'me', id: msg.id!, format: 'full' })
        await fillMissingBodies(gmail, detail.data)
        return parseEmailMessage(detail.data)
      }),
    )
    let firstError: unknown = null
    for (const r of settled) {
      if (r.status === 'fulfilled') fullMessages.push(r.value)
      else firstError ??= r.reason
    }
    // Nothing at all could be read: that is the mailbox failing (a revoked
    // connection, an outage), not one message — say so.
    if (firstError && fullMessages.length === 0 && i + BATCH >= messages.length) throw firstError
  }

  return { messages: fullMessages, nextPageToken }
}

// Fetch single email by ID
export async function fetchEmail(
  accessToken: string,
  refreshToken: string,
  messageId: string
) {
  const gmail = getGmailClient(accessToken, refreshToken)
  const response = await gmail.users.messages.get({
    userId: 'me',
    id: messageId,
    format: 'full',
  })
  await fillMissingBodies(gmail, response.data)
  return parseEmailMessage(response.data)
}

// Send email
export async function sendEmail(
  accessToken: string,
  refreshToken: string,
  to: string,
  subject: string,
  body: string,
  threadId?: string
) {
  const gmail = getGmailClient(accessToken, refreshToken)

  // Strip CR/LF from header values — otherwise a recipient or subject
  // containing "\r\nBcc: victim@x.com" injects arbitrary MIME headers
  // (header/Bcc injection). Header values are single-line by definition.
  const toHeader = sanitizeHeaderValue(to)
  // RFC 2047 when the subject is not plain ASCII (lib/email/mime-header).
  const subjectHeader = encodeEmailHeader(sanitizeHeaderValue(subject))

  // Create email in RFC 2822 format
  const emailLines = [
    `To: ${toHeader}`,
    `Subject: ${subjectHeader}`,
    'Content-Type: text/html; charset=utf-8',
    'MIME-Version: 1.0',
    '',
    body,
  ]
  const email = emailLines.join('\r\n')

  // Encode to base64url
  const encodedEmail = Buffer.from(email)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

  const response = await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: encodedEmail,
      threadId,
    },
  })

  return response.data
}

// Mark email as read
export async function markAsRead(
  accessToken: string,
  refreshToken: string,
  messageId: string
) {
  const gmail = getGmailClient(accessToken, refreshToken)
  await gmail.users.messages.modify({
    userId: 'me',
    id: messageId,
    requestBody: {
      removeLabelIds: ['UNREAD'],
    },
  })
}

// Parse email message from Gmail API response
export function parseEmailMessage(message: any) {
  const headers = message.payload?.headers || []
  const getHeader = (name: string) =>
    headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value || ''

  // The body and the files, from every part (lib/email/message-body).
  const body = messageBodies(message.payload).display
  const attachments = messageAttachments(message.payload)

  return {
    id: message.id,
    threadId: message.threadId,
    snippet: message.snippet,
    from: getHeader('From'),
    to: getHeader('To'),
    // Reply all reads Cc; reply honours Reply-To; a reopened draft shows Bcc.
    cc: getHeader('Cc'),
    bcc: getHeader('Bcc'),
    replyTo: getHeader('Reply-To'),
    // Newsletters' one-click unsubscribe (RFC 2369 / RFC 8058).
    listUnsubscribe: getHeader('List-Unsubscribe'),
    listUnsubscribePost: getHeader('List-Unsubscribe-Post'),
    subject: getHeader('Subject'),
    date: getHeader('Date'),
    body,
    labelIds: message.labelIds || [],
    isUnread: message.labelIds?.includes('UNREAD') || false,
    attachments,
  }
}