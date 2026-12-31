'use client'

// This trip's operations tasks, on its page: one per kind of service
// (lib/tasks/itinerary-tasks), each with who has it, when it is due and how
// much of its checklist is booked. "Generate tasks" (or "Sync tasks" once
// there are some) opens the same dialog as the ⋯ menu's "Generate tasks".

import { msg } from '@/lib/i18n/core'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ClipboardList, RefreshCw, Sparkles } from 'lucide-react'
import { useTripWords } from '@/components/itineraries/useTripWords'
import GenerateTasksButton from '@/components/tasks/GenerateTasksButton'
import { ChecklistSummary } from '@/components/tasks/TaskChecklist'
import type { ChecklistItem } from '@/lib/tasks/itinerary-tasks'

interface TripTask {
  id: string
  title: string
  status: string
  due_date: string | null
  checklist?: ChecklistItem[] | null
  assigned_member?: { name?: string | null } | null
}

const STATUS: Record<string, { label: string; className: string }> = {
  todo: { label: msg('To do'), className: 'bg-gray-100 text-gray-700' },
  in_progress: { label: msg('In progress'), className: 'bg-blue-50 text-blue-700' },
  done: { label: msg('Done'), className: 'bg-green-50 text-green-700' },
}


export default function TripTasksCard({ itineraryId, openSignal = 0, today }: {
  itineraryId: string
  /** Bump to open the create / sync dialog (the header's ⋯ menu). */
  openSignal?: number
  /** YYYY-MM-DD, for "overdue". */
  today: string
}) {
  const { t, tn, shortDay } = useTripWords()
  const [tasks, setTasks] = useState<TripTask[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [signal, setSignal] = useState(0)

  const load = useCallback(() => {
    fetch(`/api/tasks?itineraryId=${encodeURIComponent(itineraryId)}`)
      .then(r => r.json())
      .then(json => {
        if (json?.success && Array.isArray(json.data)) { setTasks(json.data); setFailed(false) }
        else setFailed(true)
      })
      .catch(() => setFailed(true))
  }, [itineraryId])

  useEffect(() => { load() }, [load])

  // The ⋯ menu's signal and this card's own button open the one dialog.
  useEffect(() => { if (openSignal > 0) setSignal(n => n + 1) }, [openSignal])

  const open = (tasks ?? []).filter(task => task.status !== 'done')

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-xs text-gray-500 flex items-center gap-1">
          <ClipboardList className="w-3.5 h-3.5" /> {t('Tasks')}
          {tasks && tasks.length > 0 && <span className="text-gray-400">· {tn(open.length, { one: '{count} open', other: '{count} open' })}</span>}
        </p>
        {tasks && tasks.length > 0 ? (
          <button
            type="button"
            onClick={() => setSignal(n => n + 1)}
            title={t('Bring the tasks in line with the itinerary — ticks and confirmation numbers are kept')}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-primary-300 text-primary-700 hover:bg-primary-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {t('Sync tasks')}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSignal(n => n + 1)}
            title={t('One task per kind of service, each for the department that books it')}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-primary-600 text-white hover:bg-primary-700"
          >
            <Sparkles className="w-3.5 h-3.5" /> {t('Generate tasks')}
          </button>
        )}
      </div>

      {tasks === null && !failed && <p className="text-xs text-gray-400">{t('Loading…')}</p>}
      {failed && <p className="text-xs text-gray-500">{t('Could not load the tasks.')}</p>}
      {tasks && tasks.length === 0 && (
        <p className="text-xs text-gray-500">{t('No tasks yet. Generate them to send each kind of service to its department.')}</p>
      )}

      {tasks && tasks.length > 0 && (
        <ul className="space-y-2.5">
          {tasks.map(task => {
            const st = STATUS[task.status] ?? { label: task.status, className: 'bg-gray-100 text-gray-700' }
            const overdue = !!task.due_date && task.status !== 'done' && task.due_date.slice(0, 10) < today
            return (
              <li key={task.id} className="text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-gray-900">{task.title}</span>
                  <span className={`shrink-0 px-1.5 py-0.5 rounded ${st.className}`}>{t(st.label)}</span>
                </div>
                <p className="text-gray-500 mt-0.5">
                  {task.assigned_member?.name || t('Unassigned')}
                  {task.due_date && (
                    <span className={overdue ? 'text-red-600 font-medium' : ''}> · {t('due {day}', { day: shortDay(`${task.due_date.slice(0, 10)}T00:00:00`) })}{overdue ? ` ${t('(overdue)')}` : ''}</span>
                  )}
                </p>
                {Array.isArray(task.checklist) && task.checklist.length > 0 && (
                  <div className="mt-1"><ChecklistSummary items={task.checklist} /></div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <Link href="/tasks" className="mt-3 inline-block text-xs text-primary-600 hover:underline">{t('Open the task board')}</Link>
      <GenerateTasksButton itineraryId={itineraryId} openSignal={signal} hideTrigger onSaved={load} />
    </div>
  )
}
