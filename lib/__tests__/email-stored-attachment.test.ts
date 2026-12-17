import { describe, it, expect } from 'vitest'
import { matchAttachment, canViewInBrowser } from '@/lib/email/stored-attachment'

const fresh = (names: string[]) => names.map((filename, i) => ({ id: `new-${i}`, filename, mimeType: 'application/pdf', size: 1 }))

describe('finding a stored attachment again in the mailbox', () => {
  it('takes the file at the same place with the same name, with its NEW id', () => {
    const stored = [{ id: 'old-0', filename: 'a.pdf' }, { id: 'old-1', filename: 'b.pdf' }]
    expect(matchAttachment(stored, 1, fresh(['a.pdf', 'b.pdf']))?.id).toBe('new-1')
  })
  it('finds it by name when the order differs', () => {
    const stored = [{ filename: 'a.pdf' }, { filename: 'b.pdf' }]
    expect(matchAttachment(stored, 1, fresh(['logo.png', 'b.pdf', 'a.pdf']))?.id).toBe('new-1')
  })
  it('keeps two files of the same name apart', () => {
    const stored = [{ filename: 'image.png' }, { filename: 'image.png' }]
    expect(matchAttachment(stored, 1, fresh(['image.png', 'image.png']))?.id).toBe('new-1')
    expect(matchAttachment(stored, 1, fresh(['x.pdf', 'image.png', 'image.png']))?.id).toBe('new-2')
  })
  it('gives nothing for a file that is not there', () => {
    expect(matchAttachment([{ filename: 'a.pdf' }], 0, fresh(['other.pdf']))).toBeNull()
    expect(matchAttachment([{ filename: 'a.pdf' }], 3, fresh(['a.pdf']))).toBeNull()
  })
})

describe('what may open in the browser', () => {
  it('PDFs and pictures open; pages and scripts only download', () => {
    expect(canViewInBrowser('application/pdf')).toBe(true)
    expect(canViewInBrowser('image/jpeg; name=x')).toBe(true)
    expect(canViewInBrowser('text/html')).toBe(false)
    expect(canViewInBrowser('image/svg+xml')).toBe(false)
    expect(canViewInBrowser(undefined)).toBe(false)
  })
})
