// ============================================
// An email the app writes, shown before it goes (server)
// ============================================
// Every route that emails a customer or supplier for a person answers two
// methods: POST sends, PUT returns the same email without sending it. One
// handler builds both, so what is shown is what is sent. PUT, not a flag on
// POST: a route with no preview answers 405 rather than sending.

import { NextResponse } from 'next/server'

export interface PreviewedEmail {
  to: string
  bcc?: string
  subject: string
  html: string
  /** Names of the files that go with it. */
  attachments?: string[]
}

/** The email as it would go. Nothing was sent or changed. */
export function previewResponse(...emails: PreviewedEmail[]): NextResponse {
  return NextResponse.json({ success: true, preview: emails })
}
