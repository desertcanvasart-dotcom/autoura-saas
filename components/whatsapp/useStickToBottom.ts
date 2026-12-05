'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { decideScroll, isNearBottom } from '@/lib/whatsapp/chat-scroll'

/**
 * Keeps a chat pinned to its newest message only while the reader is there.
 * See lib/whatsapp/chat-scroll.ts for the rule.
 *
 * - containerRef: the scrolling element.
 * - contentRef:   the element inside it that grows (a photo that finishes
 *                 loading keeps a reader at the bottom at the bottom).
 * - followNext(): call just before adding a message the user sent here.
 * - hasNewBelow / scrollToBottom: the "new messages" button.
 */
export function useStickToBottom(opts: {
  conversationId: string | null | undefined
  lastMessageId: string | null
  /** While the chat's messages load, the list is not shown: decide nothing yet. */
  loading: boolean
}) {
  const { conversationId, lastMessageId, loading } = opts
  const containerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const atBottomRef = useRef(true)
  const sentByMeRef = useRef(false)
  const openingRef = useRef(true)
  const conversationRef = useRef(conversationId)
  const shownLastIdRef = useRef<string | null>(null)
  const [hasNewBelow, setHasNewBelow] = useState(false)

  const toBottom = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
    atBottomRef.current = true
  }, [])

  const scrollToBottom = useCallback(() => {
    toBottom()
    setHasNewBelow(false)
  }, [toBottom])

  const followNext = useCallback(() => { sentByMeRef.current = true }, [])

  // Track where the reader is. A scroll event is the only thing that changes it,
  // so a refetch or re-render never counts as "the reader moved".
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onScroll = () => {
      const near = isNearBottom(el)
      atBottomRef.current = near
      if (near) setHasNewBelow(false)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [conversationId])

  // Runs only when the chat or its LAST message changes (not on every new array), before paint.
  useLayoutEffect(() => {
    // A different chat: its first load jumps to the bottom. Checked here, not in
    // a separate effect, so the reset can never run after the jump it arms.
    if (conversationRef.current !== conversationId) {
      conversationRef.current = conversationId
      openingRef.current = true
      atBottomRef.current = true
      shownLastIdRef.current = null
      sentByMeRef.current = false
      setHasNewBelow(false)
    }
    if (loading) return
    const action = decideScroll({
      opening: openingRef.current,
      prevLastId: shownLastIdRef.current,
      nextLastId: lastMessageId,
      atBottom: atBottomRef.current,
      sentByMe: sentByMeRef.current,
    })
    if (lastMessageId) openingRef.current = false
    shownLastIdRef.current = lastMessageId
    sentByMeRef.current = false
    if (action === 'jump' || action === 'follow') scrollToBottom()
    else if (action === 'notify') setHasNewBelow(true)
  }, [conversationId, lastMessageId, loading, scrollToBottom])

  // Content that grows after render (photos, translations): keep a reader who
  // is at the bottom there. One who scrolled up is left alone.
  const listShown = !loading && lastMessageId !== null
  useEffect(() => {
    const content = contentRef.current
    if (!listShown || !content || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => { if (atBottomRef.current) toBottom() })
    ro.observe(content)
    return () => ro.disconnect()
  }, [conversationId, listShown, toBottom])

  return { containerRef, contentRef, hasNewBelow, scrollToBottom, followNext }
}
