import { describe, it, expect } from 'vitest'
import { decideScroll, isNearBottom, NEAR_BOTTOM_PX } from './chat-scroll'

const base = { opening: false, prevLastId: 'm3', nextLastId: 'm3', atBottom: false, sentByMe: false }

describe('decideScroll', () => {
  it('a refetch with nothing new never moves a reader who scrolled up', () => {
    expect(decideScroll(base)).toBe('stay')
  })

  it('a refetch with nothing new does not move a reader at the bottom either', () => {
    expect(decideScroll({ ...base, atBottom: true })).toBe('stay')
  })

  it('a new message while reading older ones: stay put, offer the button', () => {
    expect(decideScroll({ ...base, nextLastId: 'm4' })).toBe('notify')
  })

  it('a new message while at the bottom: follow it', () => {
    expect(decideScroll({ ...base, nextLastId: 'm4', atBottom: true })).toBe('follow')
  })

  it('the user sent a message: follow it even when scrolled up', () => {
    expect(decideScroll({ ...base, nextLastId: 'm4', sentByMe: true })).toBe('follow')
  })

  it('opening a chat jumps to its newest message', () => {
    expect(decideScroll({ ...base, opening: true, prevLastId: 'x9', nextLastId: 'm3' })).toBe('jump')
  })

  it('opening an empty chat has nothing to jump to', () => {
    expect(decideScroll({ ...base, opening: true, nextLastId: null })).toBe('stay')
  })

  it('messages cleared (conversation deleted) does not move anything', () => {
    expect(decideScroll({ ...base, nextLastId: null })).toBe('stay')
  })
})

describe('isNearBottom', () => {
  it('true at the very bottom', () => {
    expect(isNearBottom({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 })).toBe(true)
  })
  it('true within the threshold', () => {
    expect(isNearBottom({ scrollTop: 600 - NEAR_BOTTOM_PX, scrollHeight: 1000, clientHeight: 400 })).toBe(true)
  })
  it('false once scrolled up past it', () => {
    expect(isNearBottom({ scrollTop: 600 - NEAR_BOTTOM_PX - 1, scrollHeight: 1000, clientHeight: 400 })).toBe(false)
  })
})
