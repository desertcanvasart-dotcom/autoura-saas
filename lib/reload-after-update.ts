// ============================================
// A page left open during an update
// ============================================
// A tab opened before a deploy keeps running the old code against the new
// server, and can crash on an answer it does not know (Reports, 2026-12-17).
// "Try again" runs the same old code; only a reload brings the new. So a page
// that crashed asks which version is live, and reloads ONCE for it: a page
// that also crashes in the newest version stays on the error screen.

const KEY = 'reloaded-for-version'

/** The commit this page was built from ('' when the build did not know it). */
export const PAGE_VERSION = process.env.NEXT_PUBLIC_BUILD_SHA ?? ''

const known = (sha: unknown): sha is string => typeof sha === 'string' && /^[0-9a-f]{7,40}$/.test(sha)

export async function reloadIfUpdated(page = PAGE_VERSION, reload = () => window.location.reload()): Promise<boolean> {
  if (!known(page)) return false
  try {
    const res = await fetch('/api/version', { cache: 'no-store' })
    const live: unknown = (await res.json())?.sha
    if (!known(live) || live === page || sessionStorage.getItem(KEY) === live) return false
    // Remembered first: where it cannot be, never reload, or it could loop.
    sessionStorage.setItem(KEY, live)
    reload()
    return true
  } catch {
    return false
  }
}
