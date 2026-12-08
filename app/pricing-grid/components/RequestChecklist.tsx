'use client'

import { openItems, type CheckedItem, type RequestStatus } from '@/lib/requests/checklist'

// What the customer asked for, beside the quote (lib/requests/checklist).

const BADGE: Record<RequestStatus, { label: string; className: string }> = {
  open: { label: 'Not priced', className: 'bg-red-100 text-red-800' },
  check: { label: 'Please check', className: 'bg-amber-100 text-amber-800' },
  reply: { label: 'Answer in reply', className: 'bg-blue-100 text-blue-800' },
  priced: { label: 'Priced', className: 'bg-green-100 text-green-800' },
  included: { label: 'Included', className: 'bg-green-100 text-green-800' },
  noted: { label: 'Noted', className: 'bg-gray-100 text-gray-700' },
}
const FOR_STAFF: RequestStatus[] = ['open', 'check', 'reply']

interface Props {
  items: CheckedItem[]
  /** The request as it came in. */
  text: string | null
  onDone: (index: number, done: boolean) => void
}

export default function RequestChecklist({ items, text, onDone }: Props) {
  const open = openItems(items).length
  return (
    <section
      aria-label="What the customer asked for"
      className={`mb-2 px-3 py-2 text-xs bg-white border rounded-lg text-gray-800 ${open ? 'border-red-300' : 'border-gray-200'}`}
    >
      {items.length > 0 && (
        <details open>
          <summary className="cursor-pointer font-medium select-none">
            What the customer asked for
            <span className={`ml-2 ${open ? 'text-red-700' : 'text-green-700'}`}>
              {open ? `${open} not in the quote yet` : 'nothing missing from the quote'}
            </span>
          </summary>
          <ul className="mt-2 divide-y divide-gray-100">
            {items.map((item, i) => {
              const badge = item.done ? { label: 'Dealt with', className: 'bg-gray-100 text-gray-700' } : BADGE[item.status]
              return (
                <li key={i} className="flex items-start gap-2 py-1.5">
                  <span className={`shrink-0 w-28 text-center px-1.5 py-0.5 rounded font-medium ${badge.className}`}>{badge.label}</span>
                  <span className="min-w-0 flex-1">
                    <span className="text-gray-900">{item.day ? `Day ${item.day}: ` : ''}{item.label}</span>
                    {item.why && !item.done && <span className="text-gray-500"> ({item.why})</span>}
                    {item.quote && <span className="block text-gray-500 break-words">&ldquo;{item.quote}&rdquo;</span>}
                  </span>
                  {(item.done || FOR_STAFF.includes(item.status)) && (
                    <label className="shrink-0 inline-flex items-center gap-1 text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.done === true}
                        onChange={e => onDone(i, e.target.checked)}
                        aria-label={`Dealt with: ${item.label}`}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                      Dealt with
                    </label>
                  )}
                </li>
              )
            })}
          </ul>
        </details>
      )}
      {text && (
        <details className={items.length > 0 ? 'mt-2' : ''}>
          <summary className="cursor-pointer font-medium text-[#556B2F] select-none">The original request</summary>
          <p className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap break-words text-gray-700">{text}</p>
        </details>
      )}
    </section>
  )
}
