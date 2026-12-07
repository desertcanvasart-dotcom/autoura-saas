// ============================================
// An answer that can take minutes, over connections that give up sooner
// ============================================
// Browsers and the proxies in between drop a request that stays silent. If the
// answer is not ready after a while, a JSON response is started and a space is
// sent now and then until it is: spaces before JSON mean nothing to the
// reader. Its status is then 200 whatever the outcome, so callers must check
// `success` in the body.

import { NextResponse } from 'next/server'

export async function keepWaiting(work: Promise<NextResponse>, afterMs = 20_000, everyMs = 10_000): Promise<Response> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const early = await Promise.race([work, new Promise<null>(done => { timer = setTimeout(() => done(null), afterMs) })]).finally(() => clearTimeout(timer))
  if (early) return early

  const bytes = new TextEncoder()
  let beat: ReturnType<typeof setInterval> | undefined
  const body = new ReadableStream<Uint8Array>({
    async start(out) {
      const send = (s: string) => { try { out.enqueue(bytes.encode(s)) } catch { clearInterval(beat) /* the reader has left */ } }
      send(' ')
      beat = setInterval(() => send(' '), everyMs)
      const answer = await work.then(r => r.text()).catch(() => JSON.stringify({ success: false, error: 'Something went wrong. Please try again.' }))
      clearInterval(beat)
      send(answer)
      try { out.close() } catch { /* already closed */ }
    },
    cancel() { clearInterval(beat) },
  })
  // no-transform: compressing would hold the spaces back.
  return new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, no-transform' } })
}
