// ============================================
// An uploaded file → its plain text
// ============================================
// Shared by the Quote Builder's upload and the Trip plans page's New plan.
// Browser side: checks the file, then /api/ai/parse-file reads it.

import { msg } from '@/lib/i18n/core'

export const ACCEPTED_EXTENSIONS = '.pdf,.png,.jpg,.jpeg,.webp,.docx'
const ACCEPTED_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]
const MAX_FILE_SIZE = 32 * 1024 * 1024 // 32MB, as the route

export type UploadedFile = { name: string; type: string; size: number; data: string }

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Why this file cannot be read, or null when it can. */
export function fileProblem(file: { type: string; size: number }): string | null {
  if (!ACCEPTED_MIME_TYPES.includes(file.type)) return msg('Unsupported file type. Use PDF, PNG, JPEG, WebP, or DOCX.')
  if (file.size > MAX_FILE_SIZE) return `File too large (${formatFileSize(file.size)}). Maximum is ${formatFileSize(MAX_FILE_SIZE)}.`
  return null
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1]) // after the data URI prefix
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

/** The file's plain text. Throws with a message fit to show. */
export async function readFileText(file: UploadedFile): Promise<string> {
  const res = await fetch('/api/ai/parse-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // One file per call: the shape the route reads.
    body: JSON.stringify({ file: file.data, filename: file.name, mimeType: file.type }),
  })
  const j = await res.json().catch(() => null)
  if (!j) throw new Error(msg('Server error during extraction. Please try again.'))
  if (!j.success) throw new Error(j.error || msg('Failed to extract text from file.'))
  const text = typeof j.text === 'string' ? j.text : ''
  if (!text.trim()) throw new Error(msg('No itinerary text found in the file.'))
  return text
}
