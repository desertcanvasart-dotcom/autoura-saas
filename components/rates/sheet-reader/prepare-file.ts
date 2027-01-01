// What the browser does to a file before it is sent: shrink a large picture
// for reading, and draw a pasted message as a picture so it can be kept in
// the supplier's Documents, which hold files.

import { msg } from '@/lib/i18n/core'
import { MAX_IMAGE_BYTES } from '@/lib/rates/sheet-reader/limits'

const toBlob = (c: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((ok, fail) => c.toBlob(b => (b ? ok(b) : fail(new Error(msg('This picture could not be prepared.')))), type, quality))

/** The file to read: itself, or a smaller copy of a large picture. */
export async function fileForReading(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size <= MAX_IMAGE_BYTES) return file
  const picture = await createImageBitmap(file).catch(() => { throw new Error(msg('This picture could not be opened.')) })
  for (let side = 3000; side >= 1500; side -= 500) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(picture.width * scale)
    canvas.height = Math.round(picture.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) break
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(picture, 0, 0, canvas.width, canvas.height)
    const blob = await toBlob(canvas, 'image/jpeg', 0.88)
    if (blob.size <= MAX_IMAGE_BYTES) return new File([blob], 'rate-sheet.jpg', { type: 'image/jpeg' })
  }
  throw new Error(msg('This picture is too large to read. Try a smaller one.'))
}

const WIDTH = 900, PAD = 40, LINE = 26, LINES_PER_PAGE = 400

/** A message as one or more pictures of its full text. */
export async function messageAsPictures(message: string, name: string): Promise<File[]> {
  const font = '17px system-ui, -apple-system, "Segoe UI", Arial, sans-serif'
  const measure = document.createElement('canvas').getContext('2d')
  if (!measure) throw new Error(msg('The message could not be kept.'))
  measure.font = font
  const fits = (s: string) => measure.measureText(s).width <= WIDTH - PAD * 2
  const lines: string[] = []
  for (const paragraph of message.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')) {
    let line = ''
    for (const word of paragraph.split(/(?<= )/)) {
      if (fits(line + word)) { line += word; continue }
      if (line) lines.push(line)
      line = ''
      // A word longer than the line (a web address) is broken by letter.
      for (const ch of word) {
        if (line && !fits(line + ch)) { lines.push(line); line = '' }
        line += ch
      }
    }
    lines.push(line)
  }
  const files: File[] = []
  for (let at = 0; at < lines.length; at += LINES_PER_PAGE) {
    const page = lines.slice(at, at + LINES_PER_PAGE)
    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = PAD * 2 + page.length * LINE
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#111'
    ctx.font = font
    page.forEach((l, i) => {
      const rtl = /^[^A-Za-z]*[֐-ࣿ]/.test(l)
      ctx.direction = rtl ? 'rtl' : 'ltr'
      ctx.textAlign = rtl ? 'right' : 'left'
      ctx.fillText(l, rtl ? WIDTH - PAD : PAD, PAD + i * LINE + 18)
    })
    const blob = await toBlob(canvas, 'image/png')
    files.push(new File([blob], `${name}${files.length ? `-${files.length + 1}` : ''}.png`, { type: 'image/png' }))
  }
  return files
}
