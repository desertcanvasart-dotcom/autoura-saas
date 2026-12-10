import { describe, it, expect } from 'vitest'
import { parseWording, withLink, openingParagraphs } from '@/lib/quotes/send-wording'

describe('the sender’s wording', () => {
  it('blank or missing fields mean the standard wording', () => {
    expect(parseWording({})).toEqual({ wording: {} })
    expect(parseWording({ subject: '  ', text: '\n' })).toEqual({ wording: {} })
    expect(parseWording({ subject: ' Hi ', opening: 'a\r\nb' })).toEqual({ wording: { subject: 'Hi', opening: 'a\nb' } })
  })
  it('refuses non-text, too long, and a subject on two lines', () => {
    expect(parseWording({ text: 5 })).toHaveProperty('error')
    expect(parseWording({ text: 'x'.repeat(4001) })).toHaveProperty('error')
    expect(parseWording({ subject: 'a\nb' })).toHaveProperty('error')
  })
  it('puts the link where marked, adds it when missing, drops the mark when there is no link', () => {
    expect(withLink('See {link} now', 'https://t/q/1')).toBe('See https://t/q/1 now')
    expect(withLink('Hello', 'https://t/q/1')).toBe('Hello\n\nhttps://t/q/1')
    expect(withLink('Hello\n\n{link}\n\nBye', null)).toBe('Hello\n\nBye')
  })
  it('splits an opening into paragraphs at blank lines', () => {
    expect(openingParagraphs('Hi,\n\nLine one\nline two\n\n\n')).toEqual(['Hi,', 'Line one\nline two'])
  })
})
