'use client'

// Run now (docs/integrations/RUNNING-AGENTS.md, stage A): start the task's AI
// agent and follow its run until it ends.

import { useEffect, useRef, useState } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { taskRefusal } from '@/components/tasks/task-refusal'
import { Play, Loader2, Hand } from 'lucide-react'

interface Run { id: string; status: string; steps: unknown[]; summary: string | null; error: string | null }

const ENDED: Record<string, string> = {
  finished: msg('Finished'),
  handed_back: msg('Handed back'),
  stopped: msg('Stopped'),
  failed: msg('Failed'),
}

export function AgentRunControl({ taskId, status, needsPerson, onDone, inline = false }: {
  taskId: string; status: string; needsPerson?: boolean | null; onDone?: () => void
  /** On one line, for the compact list; the table and board stack it under the holder. */
  inline?: boolean
}) {
  const i18n = useI18n()
  const { t, tn } = i18n
  const [run, setRun] = useState<Run | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const poll = async () => {
    try {
      const res = await fetch(`/api/tasks/${taskId}/run`, { cache: 'no-store' })
      const json = await res.json()
      const latest: Run | undefined = json?.data?.[0]
      if (latest) setRun(latest)
      if (latest?.status === 'running') timer.current = setTimeout(poll, 3000)
      else { setBusy(false); onDone?.() }
    } catch {
      setBusy(false)
    }
  }

  const start = async () => {
    setError(null)
    setBusy(true)
    try {
      const res = await fetch(`/api/tasks/${taskId}/run`, { method: 'POST' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ? taskRefusal(i18n, json.error) : t('Could not start the agent.')); setBusy(false); return }
      setRun({ id: json.data.run_id, status: 'running', steps: [], summary: null, error: null })
      timer.current = setTimeout(poll, 2000)
    } catch {
      setError(t('Could not start the agent.'))
      setBusy(false)
    }
  }

  const closed = status === 'done' || status === 'cancelled'
  return (
    // Board cards open and drag on click: the control's clicks stay its own.
    <div className={inline ? 'flex flex-wrap items-center gap-2 text-xs' : 'mt-1 flex flex-col gap-1 text-xs'}
      onClick={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
      {needsPerson && !busy && (
        <span className="inline-flex w-fit items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-700" title={t('The agent handed this task back')}>
          <Hand className="h-3 w-3" /> {t('Needs a person')}
        </span>
      )}
      {!closed && (
        <button type="button" onClick={start} disabled={busy}
          className="inline-flex w-fit items-center gap-1 rounded border border-violet-200 px-1.5 py-0.5 text-violet-700 hover:bg-violet-50 disabled:opacity-60">
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
          {busy ? tn(run?.steps?.length ?? 0, { one: 'Working… {count} step', other: 'Working… {count} steps' }) : t('Run now')}
        </button>
      )}
      {run && run.status !== 'running' && (
        <span className="max-w-[16rem] text-gray-600" title={run.summary ?? run.error ?? ''}>
          <strong>{t(ENDED[run.status] ?? run.status, undefined, 'run')}:</strong> {run.summary ?? run.error ?? ''}
        </span>
      )}
      {error && <span className="max-w-[16rem] text-red-600">{error}</span>}
    </div>
  )
}
