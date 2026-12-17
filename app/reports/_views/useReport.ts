'use client'

import { useCallback, useEffect, useState } from 'react'

/** One report of the Analytics page for the chosen period. */
export interface Report<T> {
  data: T | null
  /** 'off': this company or person does not have it (403). */
  state: 'loading' | 'ready' | 'failed' | 'off'
  retry: () => void
}

export function useReport<T>(path: string, range: string): Report<T> {
  const [held, setHeld] = useState<{ data: T | null; state: Report<T>['state'] }>({ data: null, state: 'loading' })

  const load = useCallback(async (signal?: AbortSignal) => {
    setHeld({ data: null, state: 'loading' })
    try {
      const res = await fetch(`${path}?range=${range}`, { signal })
      const json = await res.json().catch(() => ({}))
      if (signal?.aborted) return
      setHeld(json.success ? { data: json.data, state: 'ready' } : { data: null, state: res.status === 403 ? 'off' : 'failed' })
    } catch {
      if (!signal?.aborted) setHeld({ data: null, state: 'failed' })
    }
  }, [path, range])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  return { ...held, retry: () => load() }
}
