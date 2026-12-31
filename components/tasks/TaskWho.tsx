'use client'

// Who has a task (a person or an AI agent), its seat, and what an agent
// attached as its deliverables (seats and tasks, stage C).

import { useI18n } from '@/components/i18n/LanguageProvider'
import Link from 'next/link'
import { Bot, User, Armchair, Paperclip } from 'lucide-react'
import { deliverableLink, type Deliverable } from '@/lib/tasks/my-tasks'

export interface TaskWhoFields {
  assigned_member?: { name: string } | null
  assigned_agent?: { id: string; name: string } | null
  completed_by_agent?: { id: string; name: string } | null
  seat?: { id: string; name: string } | null
  deliverables?: Deliverable[] | null
}

export function TaskWho({ task, compact = false }: { task: TaskWhoFields; compact?: boolean }) {
  const { t } = useI18n()
  const agent = task.assigned_agent
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 min-w-0">
      {agent ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200 px-1.5 py-0.5" title={t('An AI agent works this task')}>
          <Bot className="h-3 w-3" />
          <span className="truncate max-w-[10rem]">{agent.name}</span>
          <span className="text-violet-500">{t('AI')}</span>
        </span>
      ) : task.assigned_member ? (
        <span className="inline-flex items-center gap-1">
          <User className="h-3 w-3" />
          {task.assigned_member.name}
        </span>
      ) : compact ? null : (
        <span className="text-gray-400">{t('Unassigned')}</span>
      )}
      {task.seat && (
        <span className="inline-flex items-center gap-1 text-gray-500" title={t('Seat: {name}', { name: task.seat.name })}>
          <Armchair className="h-3 w-3" />
          <span className="truncate max-w-[9rem]">{task.seat.name}</span>
        </span>
      )}
      {task.completed_by_agent && !agent && (
        <span className="inline-flex items-center gap-1 text-violet-600" title={t('Finished by an AI agent')}>
          <Bot className="h-3 w-3" />
          {t('done by {name}', { name: task.completed_by_agent.name })}
        </span>
      )}
      <TaskDeliverables items={task.deliverables} />
    </div>
  )
}

export function TaskDeliverables({ items }: { items?: Deliverable[] | null }) {
  const { t } = useI18n()
  if (!items?.length) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Paperclip className="h-3 w-3 text-gray-400" aria-label={t('Deliverables')} />
      {items.map(d => {
        const { label: english, href } = deliverableLink(d)
        const label = t(english)
        return href ? (
          <Link key={`${d.type}:${d.id}`} href={href} className="text-primary-600 hover:underline" onClick={e => e.stopPropagation()}>
            {label}
          </Link>
        ) : (
          <span key={`${d.type}:${d.id}`}>{label}</span>
        )
      })}
    </span>
  )
}
