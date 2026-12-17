'use client'

// ============================================
// Extras and upgrades on a booking
// ============================================
// Ported from travel-ops-pro (app/components/BookingExtrasPanel.tsx). What was
// sold AFTER the trip was sold: a second tour, a business-class upgrade, an
// extra night. Only Confirm moves money — everything above it is a
// conversation with the customer — so Confirm is the only button that changes
// what they owe, and the panel says so after it does.

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, Check, X, Sparkles, ArrowUpRight, Trash2, AlertTriangle, List, Pencil, MessageSquare } from 'lucide-react'
import { currencySymbol } from '@/lib/currency-totals'
import { extraQuantityFor } from '@/lib/extras-catalog'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useRole } from '@/hooks/useRole'
import type { ChatRef } from '@/lib/extras-chat/chat-ref'
import type { ExtraSuggestion } from '@/lib/extras-chat/suggestions'
import { closestTo, offerMessage } from '@/lib/extras-chat/offer'

type Extra = {
  id: string
  kind: 'addon' | 'upgrade'
  title: string
  description: string | null
  quantity: number
  unit_price: number | null
  currency: string | null
  supplier_cost: number | null
  status: 'requested' | 'offered' | 'accepted' | 'confirmed' | 'declined' | 'withdrawn'
  requested_via: string
  from_chat: ChatRef | null
  invoiced_at: string | null
  line_amount: number | null
}

type Payload = {
  currency: string
  booking: { total_amount: number | null; base_total_cost: number | null; extras_total: number | null }
  extras: Extra[]
  suggestions?: ExtraSuggestion[]
  confirmed_total: number | null
  excluded: Array<{ id: string; title: string; currency: string; amount: number }>
  problem: string | null
}

const STATUS_STYLE: Record<Extra['status'], string> = {
  requested: 'bg-amber-100 text-amber-800',
  offered: 'bg-blue-100 text-blue-800',
  accepted: 'bg-primary-100 text-primary-800',
  confirmed: 'bg-[#e8ede3] text-[#4a5c35]',
  declined: 'bg-gray-100 text-gray-600',
  withdrawn: 'bg-gray-100 text-gray-600',
}

const STATUS_LABEL: Record<Extra['status'], string> = {
  requested: 'Awaiting a price',
  offered: 'With the customer',
  accepted: 'Customer accepted',
  confirmed: 'Sold',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
}

const money = (amount: number | null | undefined, currency: string) =>
  amount == null ? '—' : `${currencySymbol(currency)}${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`

/** What an extra being added starts from: a customer's message. */
type Start = { title: string; agreed: boolean; ref: ChatRef; suggestionId?: string }

export default function BookingExtrasPanel({ bookingId, onTotalsChanged, chat, onOffer, onChanged, bare = false }: {
  bookingId: string
  onTotalsChanged?: () => void
  /** Opened from a conversation, with the message it was opened on (if any). */
  chat?: ChatRef
  /** Puts a drafted offer in the conversation's message box. */
  onOffer?: (text: string) => void
  onChanged?: () => void
  /** Inside another box: no frame of its own. */
  bare?: boolean
}) {
  const [start, setStart] = useState<Start | null>(chat?.words ? { title: '', agreed: false, ref: chat } : null)
  const [data, setData] = useState<Payload | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [adding, setAdding] = useState(Boolean(chat?.words))
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const dialog = useConfirmDialog()
  // Viewers read; confirming (the step that moves money) is managers' and
  // admins' — the same lines the API draws.
  const { isAdmin, isManager, isViewer } = useRole()
  const canConfirm = isAdmin || isManager
  const canAct = !isViewer

  const load = useCallback(async () => {
    const res = await fetch(`/api/bookings/${bookingId}/extras`).catch(() => null)
    if (res?.ok) setData(await res.json())
    else setError('The extras could not be loaded. Try again.')
  }, [bookingId])
  useEffect(() => { void load() }, [load])

  const act = async (extra: Extra, action: string, fields?: Record<string, unknown>) => {
    setBusy(extra.id); setError(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/extras/${extra.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...fields }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setError(body.error || 'That did not work.'); return }
      if (body.totals) {
        const cur = data?.currency || 'EUR'
        setNotice(
          action === 'withdraw'
            ? `“${extra.title}” withdrawn. The trip total is back to ${money(body.totals.total_amount, cur)} and the balance to ${money(body.totals.balance_due, cur)}.`
            : `“${extra.title}” sold. The trip total is now ${money(body.totals.total_amount, cur)} and the balance ${money(body.totals.balance_due, cur)} — the deposit is unchanged, extras settle with the balance.`
        )
        onTotalsChanged?.()
      }
      await load()
    } finally { setBusy(null) }
  }

  const remove = async (extra: Extra) => {
    const ok = await dialog.confirm({
      title: 'Delete this extra?',
      message: `“${extra.title}” has not been sold, so nothing on the booking changes.`,
      confirmText: 'Delete',
      variant: 'danger',
    })
    if (!ok) return
    setBusy(extra.id); setError(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/extras/${extra.id}`, { method: 'DELETE' })
      if (!res.ok) setError((await res.json().catch(() => ({})))?.error || 'Could not delete it.')
      await load()
    } finally { setBusy(null) }
  }

  // A suggestion from the customer's messages: theirs to accept or not an extra.
  const settle = async (s: ExtraSuggestion, action: 'accept' | 'dismiss') => {
    setBusy(s.id); setError(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/extras/suggestions/${s.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
      }).catch(() => null)
      if (!res?.ok) setError((await res?.json().catch(() => null))?.error || 'That did not work.')
      await load()
      onChanged?.()
    } finally { setBusy(null) }
  }

  if (!data) return error ? <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p> : null

  const live = data.extras.filter(e => e.status !== 'declined' && e.status !== 'withdrawn')
  const closed = data.extras.filter(e => e.status === 'declined' || e.status === 'withdrawn')
  const currency = data.currency
  const suggestions = data.suggestions ?? []
  const draftOffer = (e: Extra) => {
    if (e.unit_price != null) onOffer?.(offerMessage({ title: e.title, quantity: e.quantity, unitPrice: Number(e.unit_price), currency: e.currency || currency }))
  }

  return (
    <div id="extras" className={bare ? '' : 'bg-white rounded-xl border border-gray-200 p-6 scroll-mt-20'}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary-500" />
          Extras and upgrades
          {data.confirmed_total ? (
            <span className="text-sm font-normal text-gray-500">— {money(data.confirmed_total, currency)} sold</span>
          ) : null}
        </h3>
{canAct && (
        <button type="button" onClick={() => { setAdding(v => !v); setStart(chat ? { title: '', agreed: false, ref: chat } : null); setError(null) }}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-primary-500 border border-primary-500 rounded-lg hover:bg-[#e8ede3]">
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
        )}
      </div>

      {notice && <p className="text-sm text-[#4a5c35] bg-[#e8ede3] rounded-lg px-3 py-2 mb-3">{notice}</p>}
      {error && <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2 mb-3">{error}</p>}
      {data.problem && (
        <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2 mb-3 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" /> {data.problem}
        </p>
      )}
      {data.excluded.length > 0 && (
        <p className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2 mb-3">
          Not in the trip total because they are in another currency, and nothing here converts one:{' '}
          {data.excluded.map(x => `${x.title} (${money(x.amount, x.currency)})`).join(', ')}. Invoice these separately.
        </p>
      )}

      {suggestions.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 mb-3 space-y-2" data-testid="extra-suggestions">
          <p className="text-xs font-medium text-amber-900 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5" /> In the customer&rsquo;s messages, not on the booking yet
          </p>
          {suggestions.map(s => (
            <div key={s.id} className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1 basis-48">
                <p className="text-sm text-gray-900">
                  <span className="font-medium">{s.title}</span>{' '}
                  <span className="text-xs text-amber-900">{s.agreed ? 'They said yes' : 'They asked for it'}</span>
                </p>
                <p className="text-xs text-gray-600 break-words">&ldquo;{s.words}&rdquo;</p>
              </div>
              {canAct && (
                <div className="flex items-center gap-1 flex-shrink-0">
                  {busy === s.id && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
                  <button type="button" disabled={busy === s.id}
                    onClick={() => {
                      if (s.extra_id) { void settle(s, 'accept'); return }
                      setError(null); setAdding(true)
                      setStart({ title: s.title, agreed: s.agreed, suggestionId: s.id, ref: { channel: s.channel, conversation_id: s.conversation_id, words: s.words } })
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-40">
                    {s.extra_id ? 'Mark accepted' : 'Add'}
                  </button>
                  <button type="button" disabled={busy === s.id} onClick={() => settle(s, 'dismiss')}
                    className="px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40">
                    Not an extra
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {adding && canAct && (
        <AddExtra key={start?.suggestionId ?? start?.ref.words ?? 'new'} bookingId={bookingId} currency={currency} start={start}
          onDone={async () => { setAdding(false); setStart(null); await load(); onChanged?.() }} onError={setError} />
      )}

      {live.length === 0 && !adding && (
        <p className="text-sm text-gray-500">
          Nothing extra sold on this booking yet. Add one when the customer asks for another tour, a better cabin, or an extra night.
        </p>
      )}

      <div className="divide-y">
        {[...live, ...closed].map(e => (
          <div key={e.id} className="py-2.5 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <p className="text-sm text-gray-900 flex items-center gap-1.5 flex-wrap">
                {e.kind === 'upgrade' && <ArrowUpRight className="w-3.5 h-3.5 text-primary-500 flex-shrink-0" />}
                <span className="font-medium">{e.title}</span>
                {e.quantity > 1 && <span className="text-gray-500">× {e.quantity}</span>}
                <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_STYLE[e.status]}`}>{STATUS_LABEL[e.status]}</span>
                {e.requested_via === 'portal' && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-primary-100 text-primary-800">from the portal</span>
                )}
                {e.from_chat && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-primary-100 text-primary-800">{e.from_chat.channel === 'whatsapp' ? 'from WhatsApp' : 'from an email'}</span>
                )}
              </p>
              {e.description && <p className="text-xs text-gray-600 mt-0.5">{e.description}</p>}
              {e.from_chat?.words && <p className="text-xs text-gray-600 mt-0.5 break-words">&ldquo;{e.from_chat.words}&rdquo;</p>}
              <p className="text-xs text-gray-500 mt-0.5">
                {e.line_amount == null ? 'No price yet' : `${money(e.line_amount, e.currency || currency)}${e.kind === 'upgrade' ? ' (difference)' : ''}`}
                {e.invoiced_at && ' · invoiced'}
              </p>
            </div>

            {canAct && <div className="flex flex-wrap items-center gap-1">
              {busy === e.id && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
              {e.status === 'requested' && (
                <PriceButton disabled={busy === e.id} currency={currency}
                  onPrice={(price, cur) => act(e, 'price', { unit_price: price, currency: cur })} />
              )}
              {onOffer && e.status === 'offered' && (
                <button type="button" onClick={() => draftOffer(e)} title="Puts the offer in the message box. You read it and send it."
                  className="px-2.5 py-1 text-xs font-medium text-primary-500 border border-primary-500 rounded-lg hover:bg-[#e8ede3]">
                  Write the offer
                </button>
              )}
              {e.status === 'offered' && (
                <button type="button" onClick={() => act(e, 'accept')} disabled={busy === e.id}
                  className="px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40">
                  They said yes
                </button>
              )}
              {canConfirm && (e.status === 'offered' || e.status === 'accepted') && (
                <button type="button" onClick={() => act(e, 'confirm')} disabled={busy === e.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-40">
                  <Check className="w-3.5 h-3.5" /> Confirm
                </button>
              )}
              {(e.status === 'requested' || e.status === 'offered') && (
                <button type="button" onClick={() => act(e, 'decline')} disabled={busy === e.id}
                  className="px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40">
                  Decline
                </button>
              )}
              {(e.status === 'accepted' || (canConfirm && e.status === 'confirmed')) && !e.invoiced_at && (
                <button type="button" onClick={() => act(e, 'withdraw')} disabled={busy === e.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40">
                  <X className="w-3.5 h-3.5" /> Withdraw
                </button>
              )}
              {(e.status === 'requested' || e.status === 'offered') && (
                <button type="button" onClick={() => remove(e)} disabled={busy === e.id}
                  title="Delete" className="p-1 text-gray-400 hover:text-red-600 disabled:opacity-40">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>}
          </div>
        ))}
      </div>
    </div>
  )
}

// A price and its currency are entered together, because half of one is not a
// price — the API refuses the pair anyway.
function PriceButton({ currency, disabled, onPrice }: { currency: string; disabled: boolean; onPrice: (price: string, currency: string) => void }) {
  const [open, setOpen] = useState(false)
  const [price, setPrice] = useState('')
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} disabled={disabled}
        className="px-2.5 py-1 text-xs font-medium text-primary-500 border border-primary-500 rounded-lg hover:bg-[#e8ede3] disabled:opacity-40">
        Price it
      </button>
    )
  }
  return (
    <div className="flex items-center gap-1">
      <span className="text-xs text-gray-500">{currencySymbol(currency)}</span>
      <input type="number" min="0" step="0.01" value={price} autoFocus onChange={e => setPrice(e.target.value)}
        className="w-24 px-2 py-1 text-xs border border-gray-300 rounded-lg" />
      <button type="button" disabled={disabled || price === ''}
        onClick={() => { onPrice(price, currency); setOpen(false); setPrice('') }}
        className="px-2 py-1 text-xs font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-40">
        Save
      </button>
      <button type="button" onClick={() => setOpen(false)} className="p-1 text-gray-400 hover:text-gray-600"><X className="w-3.5 h-3.5" /></button>
    </div>
  )
}

// ============================================
// Adding one: pick it, or type it
// ============================================
// Picking is the default because a typed extra drifts — two agents name the
// same tour differently, the price is whatever was remembered, and no supplier
// cost comes with it, so the P&L reads the whole thing as margin.

type CatalogItem = {
  source_kind: string
  source_id: string
  title: string
  subtitle: string | null
  supplier_id: string | null
  supplier_cost: number | null
  supplier_currency: string | null
  unit_price: number | null
  currency: string
  price_note: string
  unit: 'per_person' | 'per_booking'
}
type CatalogGroup = { source: string; label: string; items: CatalogItem[] }

type AddProps = { bookingId: string; currency: string; start: Start | null; onDone: () => void; onError: (msg: string | null) => void }

/** What is sent along when the extra comes from a conversation. */
const startFields = (start: Start | null, agreed: boolean) =>
  start ? { from_chat: start.ref, suggestion_id: start.suggestionId, customer_agreed: agreed } : {}

function AddExtra(props: AddProps) {
  const [mode, setMode] = useState<'catalog' | 'manual'>('catalog')
  const [agreed, setAgreed] = useState(props.start?.agreed ?? false)
  const start = props.start
  const tab = (active: boolean) =>
    `inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border ${active ? 'bg-primary-500 text-white border-primary-500' : 'bg-white text-gray-700 border-gray-300'}`
  return (
    <div className="bg-gray-50 rounded-lg p-3 mb-3">
      <div className="flex gap-2 mb-3">
        <button type="button" onClick={() => setMode('catalog')} className={tab(mode === 'catalog')}><List className="w-3.5 h-3.5" /> From the catalogue</button>
        <button type="button" onClick={() => setMode('manual')} className={tab(mode === 'manual')}><Pencil className="w-3.5 h-3.5" /> Type it in</button>
      </div>
      {start?.ref.words && <p className="text-xs text-gray-600 mb-2 break-words">Their message: &ldquo;{start.ref.words}&rdquo;</p>}
      {start && (
        <label className="flex items-center gap-2 text-xs text-gray-700 mb-3">
          <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="rounded border-gray-300" />
          The customer has already agreed to the price
        </label>
      )}
      {mode === 'catalog'
        ? <CatalogPicker {...props} agreed={agreed} onTypeInstead={() => setMode('manual')} />
        : <AddExtraForm {...props} agreed={agreed} />}
    </div>
  )
}

function CatalogPicker({ bookingId, currency, start, agreed, onDone, onError, onTypeInstead }: AddProps & { agreed: boolean; onTypeInstead: () => void }) {
  const [groups, setGroups] = useState<CatalogGroup[] | null>(null)
  const [numTravelers, setNumTravelers] = useState(1)
  const [busy, setBusy] = useState<string | null>(null)
  const [prices, setPrices] = useState<Record<string, string>>({})

  useEffect(() => {
    let alive = true
    fetch(`/api/bookings/${bookingId}/extras/catalog`)
      .then(r => (r.ok ? r.json() : { groups: [] }))
      .then(d => {
        if (!alive) return
        setGroups(d.groups || [])
        if (Number.isFinite(d.num_travelers) && d.num_travelers > 0) setNumTravelers(d.num_travelers)
      })
      .catch(() => { if (alive) setGroups([]) })
    return () => { alive = false }
  }, [bookingId])

  const add = async (item: CatalogItem, kind: 'addon' | 'upgrade') => {
    // An unpriced row cannot be added blind — the office types the price into
    // the row first, and that typed figure is what gets used.
    const typed = prices[item.source_id]
    const unitPrice = item.unit_price ?? (typed === '' || typed === undefined ? null : Number(typed))
    if (unitPrice == null) { onError('Set a price for this option first.'); return }
    // A per-person row covers the whole party: quantity is the pax count.
    // This used to be a hardcoded 1, so a per-person extra on a 6-pax
    // booking billed one person's worth. The office can still edit the
    // quantity afterwards.
    const quantity = extraQuantityFor(item.unit, numTravelers)
    setBusy(item.source_id); onError(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/extras`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind, title: item.title, description: item.subtitle, quantity, unit_price: unitPrice, currency,
          supplier_cost: item.supplier_cost, supplier_currency: item.supplier_currency, supplier_id: item.supplier_id,
          source_kind: item.source_kind, source_id: item.source_id, ...startFields(start, agreed),
        }),
      })
      if (!res.ok) { onError((await res.json().catch(() => ({})))?.error || 'Could not add it.'); return }
      onDone()
    } finally { setBusy(null) }
  }

  if (groups === null) return <p className="text-sm text-gray-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading the catalogue…</p>
  if (groups.length === 0) {
    return (
      <p className="text-sm text-gray-500">
        Nothing in the catalogue for this trip yet — mark options on the programme&rsquo;s variations, flag an attraction as a sellable extra, or add extras under Sell → Extras.{' '}
        <button type="button" onClick={onTypeInstead} className="text-primary-500 underline">Type one in instead.</button>
      </p>
    )
  }
  // The rows nearest to what they asked for come first, as a shortcut.
  const close = start ? closestTo(groups.flatMap(g => g.items), `${start.title} ${start.ref.words ?? ''}`) : []
  const shown = close.length ? [{ source: 'closest', label: 'Closest to their message', items: close }, ...groups] : groups
  return (
    <div className="space-y-3">
      {shown.map(g => (
        <div key={g.source}>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{g.label}</p>
          <div className="divide-y bg-white rounded-lg border">
            {g.items.map(item => (
              <div key={item.source_id} className="p-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900">{item.title}</p>
                  {item.subtitle && <p className="text-xs text-gray-600">{item.subtitle}</p>}
                  <p className="text-xs text-gray-500">
                    {item.unit_price == null ? item.price_note : `${money(item.unit_price, currency)} · ${item.price_note}`}
                    {item.unit === 'per_person' && numTravelers > 1 && ` · × ${numTravelers} travellers`}
                    {item.supplier_cost != null && ` · we pay ${money(item.supplier_cost, item.supplier_currency || currency)}`}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {item.unit_price == null && (
                    <input type="number" min="0" step="0.01" placeholder="price" value={prices[item.source_id] ?? ''}
                      onChange={e => setPrices(p => ({ ...p, [item.source_id]: e.target.value }))}
                      className="w-24 px-2 py-1 text-xs border border-gray-300 rounded-lg" />
                  )}
                  {busy === item.source_id && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
                  <button type="button" onClick={() => add(item, 'addon')} disabled={busy === item.source_id}
                    className="px-2.5 py-1 text-xs font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-40">Add</button>
                  <button type="button" onClick={() => add(item, 'upgrade')} disabled={busy === item.source_id}
                    title="Add as an upgrade — the price is the difference, not the new price"
                    className="px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40">As upgrade</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="text-xs text-gray-500">Adding it changes nothing the customer owes — it becomes an offer. Confirm does that, once they have agreed.</p>
    </div>
  )
}

function AddExtraForm({ bookingId, currency, start, agreed, onDone, onError }: AddProps & { agreed: boolean }) {
  const [kind, setKind] = useState<'addon' | 'upgrade'>('addon')
  const [title, setTitle] = useState(start?.title ?? '')
  const [quantity, setQuantity] = useState('1')
  const [price, setPrice] = useState('')
  const [supplierCost, setSupplierCost] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy || !title.trim()) return
    setBusy(true); onError(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/extras`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind, title, quantity, unit_price: price === '' ? null : price, currency,
          supplier_cost: supplierCost === '' ? null : supplierCost, supplier_currency: currency,
          ...startFields(start, agreed),
        }),
      })
      if (!res.ok) { onError((await res.json().catch(() => ({})))?.error || 'Could not add it.'); return }
      onDone()
    } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex gap-2">
        {(['addon', 'upgrade'] as const).map(k => (
          <button key={k} type="button" onClick={() => setKind(k)}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg border ${kind === k ? 'bg-primary-500 text-white border-primary-500' : 'bg-white text-gray-700 border-gray-300'}`}>
            {k === 'addon' ? 'Add-on' : 'Upgrade'}
          </button>
        ))}
      </div>
      <input value={title} onChange={e => setTitle(e.target.value)} required
        placeholder={kind === 'upgrade' ? 'Economy → Business, Cairo–Aswan' : 'Extra day at Abu Simbel'}
        className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg" />
      <div className="grid grid-cols-3 gap-2">
        <label className="text-xs text-gray-600">Quantity
          <input type="number" min="1" value={quantity} onChange={e => setQuantity(e.target.value)} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg" />
        </label>
        <label className="text-xs text-gray-600">{kind === 'upgrade' ? `Difference each (${currencySymbol(currency)})` : `Price each (${currencySymbol(currency)})`}
          <input type="number" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} placeholder="leave blank to quote later" className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg" />
        </label>
        <label className="text-xs text-gray-600">We pay each ({currencySymbol(currency)})
          <input type="number" min="0" step="0.01" value={supplierCost} onChange={e => setSupplierCost(e.target.value)} placeholder="optional" className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg" />
        </label>
      </div>
      <p className="text-xs text-gray-500">Adding it changes nothing the customer owes. Confirm does that, once they have agreed.</p>
      <button type="submit" disabled={busy || !title.trim()}
        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-40">
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Add
      </button>
    </form>
  )
}
