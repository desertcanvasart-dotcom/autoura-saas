// Shared types for the inbox page and its parts.

// UPDATED: Email export interface with attachments
export interface Email {
  id: string
  threadId: string
  snippet: string
  from: string
  to: string
  cc?: string
  bcc?: string
  replyTo?: string
  /** RFC 2369 List-Unsubscribe and RFC 8058 List-Unsubscribe-Post. */
  listUnsubscribe?: string
  listUnsubscribePost?: string
  subject: string
  date: string
  body: string
  isUnread: boolean
  /** Our own message: the person whose login sent it (the mailbox is shared). */
  sentBy?: { userId: string | null; name: string } | null
  labelIds?: string[]
  // NEW: Attachments support
  attachments?: Array<{
    id: string
    filename: string
    mimeType: string
    size: number
    /** A picture shown inside the text (`cid:`). */
    contentId?: string
  }>
}

export interface Attachment {
  filename: string
  mimeType: string
  data: string
  size: number
}

export interface EmailSignature {
  id: string
  name: string
  content: string
  is_default: boolean
}

export interface EmailTemplate {
  id: string
  name: string
  subject: string
  content: string
  category: string
  channel?: string 
}

export interface GmailLabel {
  id: string
  name: string
  type: 'system' | 'user'
  color?: {
    backgroundColor: string
    textColor: string
  }
}

// NEW: Client export interface for template placeholders
export interface Client {
  id: string
  name: string
  email: string
  phone?: string
}

