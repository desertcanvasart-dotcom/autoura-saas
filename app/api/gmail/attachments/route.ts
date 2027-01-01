import { msg } from '@/lib/i18n/core'
import { gmailReconnectResponse } from '@/lib/gmail-reconnect'
import { messagesDenied } from '@/lib/api-role-gate'
import { sealToken, openToken } from '@/lib/token-crypto'
import { NextRequest, NextResponse } from 'next/server'
import { google } from '@/lib/google'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { attachmentNameParams } from '@/lib/email/mime-header'

// GET /api/gmail/attachments?userId=xxx&messageId=xxx&attachmentId=xxx&filename=xxx
export async function GET(request: NextRequest) {
  try {
    // Authenticate user first (session + active tenant membership)
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }
    const closed = messagesDenied(authResult.role)
    if (closed) return closed
    const user = authResult.user!
    // The mailbox of the company being worked in (migration 415: one per
    // person per company).
    const mailboxTenant = authResult.tenant_id!
    const supabase = createAdminClient()

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const messageId = searchParams.get('messageId')
    const attachmentId = searchParams.get('attachmentId')
    const filename = searchParams.get('filename') || 'attachment'

    if (!userId || !messageId || !attachmentId) {
      return NextResponse.json(
        { error: 'Missing required parameters' },
        { status: 400 }
      )
    }

    // Verify authenticated user matches requested userId
    if (user.id !== userId) {
      return NextResponse.json({ error: msg('Unauthorized access to this user data') }, { status: 403 })
    }

    // Get user's Gmail tokens
    const { data: tokenData, error: tokenError } = await (supabase as any)
      .from('gmail_tokens')
      .select('*')
      .eq('user_id', userId)
      .eq('tenant_id', mailboxTenant)
      .maybeSingle()

    if (tokenError || !tokenData) {
      return NextResponse.json(
        { error: msg('Gmail not connected') },
        { status: 401 }
      )
    }

    // Set up OAuth2 client
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    )

    oauth2Client.setCredentials({
      access_token: openToken(tokenData.access_token),
      refresh_token: openToken(tokenData.refresh_token),
    })

    // Check if token needs refresh
    if (new Date(tokenData.token_expiry) < new Date()) {
      const { credentials } = await oauth2Client.refreshAccessToken()
      
      await (supabase as any)
        .from('gmail_tokens')
        .update({
          access_token: sealToken(credentials.access_token),
          token_expiry: new Date(credentials.expiry_date!).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('tenant_id', mailboxTenant)

      oauth2Client.setCredentials(credentials)
    }

    const gmail = google.gmail({ version: 'v1', auth: oauth2Client })

    // Get the attachment
    const attachment = await gmail.users.messages.attachments.get({
      userId: 'me',
      messageId: messageId,
      id: attachmentId,
    })

    if (!attachment.data.data) {
      return NextResponse.json(
        { error: msg('Attachment not found') },
        { status: 404 }
      )
    }

    // Decode base64url to base64, then to buffer
    const base64Data = attachment.data.data
      .replace(/-/g, '+')
      .replace(/_/g, '/')
    
    const buffer = Buffer.from(base64Data, 'base64')

    // Determine content type from filename
    const contentType = getContentType(filename)

    // Return the file as a download
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        // ASCII fallback plus RFC 6266/2231 filename*: a percent-encoded plain
        // filename= saved "Reservación.pdf" as "Reservaci%C3%B3n.pdf".
        'Content-Disposition': `attachment; ${attachmentNameParams(filename).disposition}`,
        'Content-Length': buffer.length.toString(),
      },
    })

  } catch (error: any) {
    const reconnect = gmailReconnectResponse(error)
    if (reconnect) return reconnect
    console.error('Error downloading attachment:', error)
    return NextResponse.json(
      { error: error.message || msg('Failed to download attachment') },
      { status: 500 }
    )
  }
}

function getContentType(filename: string): string {
  const ext = filename.toLowerCase().split('.').pop() || ''
  
  const mimeTypes: Record<string, string> = {
    // Documents
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xls': 'application/vnd.ms-excel',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'ppt': 'application/vnd.ms-powerpoint',
    'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'txt': 'text/plain',
    'csv': 'text/csv',
    'rtf': 'application/rtf',
    
    // Images
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'svg': 'image/svg+xml',
    'bmp': 'image/bmp',
    'ico': 'image/x-icon',
    
    // Archives
    'zip': 'application/zip',
    'rar': 'application/x-rar-compressed',
    '7z': 'application/x-7z-compressed',
    'tar': 'application/x-tar',
    'gz': 'application/gzip',
    
    // Audio/Video
    'mp3': 'audio/mpeg',
    'wav': 'audio/wav',
    'mp4': 'video/mp4',
    'avi': 'video/x-msvideo',
    'mov': 'video/quicktime',
    
    // Code/Data
    'json': 'application/json',
    'xml': 'application/xml',
    'html': 'text/html',
    'css': 'text/css',
    'js': 'application/javascript',
    
    // Other
    'eml': 'message/rfc822',
    'ics': 'text/calendar',
  }

  return mimeTypes[ext] || 'application/octet-stream'
}
