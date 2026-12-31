'use client'

// ============================================
// ROOMS and ROOMING LISTS on a booking (docs/plans/ROOMING-LISTS.md)
// ============================================
// part="rooms" (Travellers tab): who sleeps with whom, for the whole trip,
// with a first suggestion when nobody is in a room yet, and the lists below.
// part="lists" (Suppliers tab): the lists only.
// The lists: one list per hotel or Nile
// cruise with that stay's dates: print, copy for WhatsApp, or email after a
// preview. A list sent before shows "Changed since sent" once a name, room
// or date changes.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { BedDouble, Copy, Loader2, Mail, Printer, Sparkles, AlertTriangle, Check } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { useBookingWords } from '@/components/booking/useBookingWords'
import { previewBeforeSend } from '@/lib/email/show-preview'
import {
  ROOM_KINDS, ROOM_KIND_LABEL, guestName, longDate, roomingText, roomingWarnings, roomsOf, suggestRooms,
  type Room, type RoomKind, type Stay, type Traveller,
} from '@/lib/rooming'

interface RoomingStay extends Stay { email: string | null; hash: string; changed: boolean }
interface Data {
  booking: { id: string; number: string | null; trip_name: string | null }
  company: string | null
  travellers: Traveller[]
  rooms: Room[]
  unplaced: Traveller[]
  stays: RoomingStay[]
}
type Plan = Record<string, { room_no: number | null; room_kind: RoomKind | null }>

const esc = (v: string) => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

export default function RoomingPanel({ bookingId, part, canEdit, notify }: {
  bookingId: string
  part: 'rooms' | 'lists'
  canEdit: boolean
  notify: (type: 'success' | 'error' | 'info', message: string) => void
}) {
  const words = useBookingWords()
  const { t, tn, date, day } = words
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState<Plan | null>(null)
  const [saving, setSaving] = useState(false)
  const [passports, setPassports] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/rooming`, { cache: 'no-store' })
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error()
      setData(json.data)
      setFailed(false)
    } catch { setFailed(true) }
  }, [bookingId])
  useEffect(() => { void load() }, [load])

  const startEdit = (suggest: boolean) => {
    if (!data) return
    const plan: Plan = {}
    const from = suggest ? suggestRooms(data.travellers) : data.travellers.map(p => ({ id: p.id, room_no: p.room_no, room_kind: (p.room_kind as RoomKind | null) }))
    for (const p of from) plan[p.id] = { room_no: p.room_no, room_kind: p.room_kind }
    setEditing(plan)
  }

  // The rooms as they would be saved, for the editor.
  const draft = useMemo(() => {
    if (!data || !editing) return null
    return roomsOf(data.travellers.map(p => ({ ...p, ...editing[p.id] })))
  }, [data, editing])

  const save = async () => {
    if (!editing) return
    setSaving(true)
    try {
      // A room whose type wasn't picked gets the usual one for its people.
      const rooms = draft?.rooms ?? []
      const body = Object.entries(editing).map(([id, p]) => {
        const room = rooms.find(r => r.no === p.room_no)
        return { id, room_no: p.room_no, room_kind: p.room_no ? (p.room_kind ?? room?.kind ?? null) : null }
      })
      const res = await fetch(`/api/bookings/${bookingId}/rooming`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rooms: body }) })
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(t(json.error || 'Could not save the rooms'))
      setData(json.data)
      setEditing(null)
      notify('success', t('Rooms saved'))
    } catch (e) {
      notify('error', e instanceof Error ? e.message : t('Could not save the rooms'))
    } finally {
      setSaving(false)
    }
  }

  const textFor = (s: RoomingStay) => roomingText(s, data!.rooms, { passports, reference: data!.booking.number }, data!.company)

  const markSent = async (s: RoomingStay) => {
    const res = await fetch(`/api/bookings/${bookingId}/rooming/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stay_key: s.key, mark_only: true }) })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json.success) notify('error', t(json.error || 'Could not note it as sent'))
    await load()
  }

  const copy = async (s: RoomingStay) => {
    try {
      await navigator.clipboard.writeText(textFor(s))
      notify('success', t('Copied: paste it in WhatsApp'))
      await markSent(s)
    } catch { notify('error', t('It could not be copied.')) }
  }

  const print = async (s: RoomingStay) => {
    const w = window.open('', '_blank', 'width=800,height=900')
    if (!w) { notify('error', t('Allow pop-ups to print.')); return }
    w.document.write(printable(s, data!, passports))
    w.document.close()
    w.focus()
    w.print()
    await markSent(s)
  }

  const email = async (s: RoomingStay) => {
    const url = `/api/bookings/${bookingId}/rooming/send`
    const body = { stay_key: s.key, passports }
    setBusy(s.key)
    try {
      if (!(await previewBeforeSend(url, body))) return
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) { notify('error', t(json.error || 'Could not send it')); return }
      notify('success', t('Rooming list emailed to {to}', { to: json.emailed }))
      await load()
    } catch (e) {
      notify('error', t((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  if (failed) return <p className="text-sm text-red-700">{t('The rooms could not be loaded.')}</p>
  if (!data) return <p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />{t('Loading rooms…')}</p>

  const warnings = roomingWarnings(data.rooms, data.unplaced, words)
  const when = (iso: string | null) => (iso ? date(iso, { day: 'numeric', month: 'short' }) : '')
  const listsBlock = !data.stays.length ? null : (
      <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-gray-900">{t('Rooming lists')}</h3>
            <p className="text-xs text-gray-500">{t('One for each hotel and Nile cruise, with its own dates.')}</p>
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs text-gray-700">
            <input type="checkbox" checked={passports} onChange={e => setPassports(e.target.checked)} />
            {t('Include passports, nationality and date of birth')}
          </label>
        </div>
        {!data.rooms.length ? (
          <p className="text-sm text-gray-600">{t('Put the travellers in rooms first (Travellers tab).')}</p>
        ) : (
          <>
            {warnings.length > 0 && (
              <p className="flex items-start gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />{warnings.join(' ')} {t('You can still send it.')}
              </p>
            )}
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
              {data.stays.map(s => (
                <li key={s.key} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 break-words">{s.kind === 'cruise' ? '🛳 ' : '🏨 '}{s.name}</p>
                    <p className="text-xs text-gray-500">
                      {day(s.check_in)} → {day(s.check_out)} · {tn(s.nights, { one: '{count} night', other: '{count} nights' })}
                      {s.changed ? <span className="ml-1 font-medium text-amber-700">· {t('Changed since sent {day}', { day: when(s.sent_at) })}</span>
                        : s.sent_at ? <span className="ml-1 text-green-700">· {t('Sent {day}', { day: when(s.sent_at) })}</span> : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs">
                    <button type="button" onClick={() => void print(s)} className="inline-flex items-center gap-1 text-gray-700 hover:underline"><Printer className="w-3.5 h-3.5" />{t('Print')}</button>
                    <button type="button" onClick={() => void copy(s)} className="inline-flex items-center gap-1 text-gray-700 hover:underline"><Copy className="w-3.5 h-3.5" />{t('Copy for WhatsApp')}</button>
                    {canEdit && (s.email ? (
                      <button type="button" disabled={busy === s.key} onClick={() => void email(s)} className="inline-flex items-center gap-1 font-medium text-primary-700 hover:underline disabled:opacity-50">
                        {busy === s.key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}{s.changed || s.sent_at ? t('Send again') : t('Email it')}
                      </button>
                    ) : <span className="text-gray-400">{t('No email on file')}</span>)}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
  )
  if (part === 'lists') return listsBlock

  // ---------- part="rooms" (and the lists below it on the Travellers tab) ----------
  const shown = editing && draft ? draft : { rooms: data.rooms, unplaced: data.unplaced }
  const maxRoom = Math.max(0, ...Object.values(editing ?? {}).map(p => p.room_no ?? 0))
  const n = (p: Traveller) => data.travellers.findIndex(x => x.id === p.id) + 1
  const setPerson = (id: string, room_no: number | null) => setEditing(e => e && ({ ...e, [id]: { room_no, room_kind: null } }))
  const setRoomKind = (no: number, kind: RoomKind) =>
    setEditing(e => e && Object.fromEntries(Object.entries(e).map(([id, p]) => [id, p.room_no === no ? { ...p, room_kind: kind } : p])))

  return (
    <div className="space-y-4">
    <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-base font-semibold text-gray-900"><BedDouble className="w-4 h-4" />{t('Rooms')}</h3>
          <p className="text-xs text-gray-500">{t('Who sleeps with whom, for the whole trip. The rooming lists are made from this.')}</p>
        </div>
        {canEdit && !editing && data.travellers.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {!data.rooms.length && (
              <button type="button" onClick={() => startEdit(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700">
                <Sparkles className="w-4 h-4" />{t('Suggest rooms')}
              </button>
            )}
            <button type="button" onClick={() => startEdit(false)} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
              {data.rooms.length ? t('Change rooms') : t('Place by hand')}
            </button>
          </div>
        )}
      </div>

      {!data.travellers.length && <p className="text-sm text-gray-600">{t('Add the travellers first.')}</p>}
      {!editing && data.travellers.length > 0 && !data.rooms.length && <p className="text-sm text-gray-600">{t('Nobody is in a room yet.')}</p>}

      {shown.rooms.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {shown.rooms.map(r => (
            <div key={r.no} className="rounded-lg border border-gray-200 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-gray-900">{t('Room {n}', { n: r.no })}</p>
                {editing ? (
                  <select aria-label={t('Room {n} type', { n: r.no })} value={r.kind} onChange={e => setRoomKind(r.no, e.target.value as RoomKind)} className="!w-28 rounded border border-gray-300 px-1.5 py-0.5 text-xs">
                    {ROOM_KINDS.map(k => <option key={k} value={k}>{t(ROOM_KIND_LABEL[k], undefined, 'room')}</option>)}
                  </select>
                ) : <span className="text-xs text-gray-600">{t(ROOM_KIND_LABEL[r.kind], undefined, 'room')}</span>}
              </div>
              <ul className="mt-1 space-y-0.5">
                {r.guests.map(g => (
                  <li key={g.id} className="flex items-center justify-between gap-2 text-sm text-gray-700">
                    <span className="min-w-0 break-words">{guestName(g, n(g), words)}{g.passenger_type === 'child' ? ` ${t('(child)')}` : g.passenger_type === 'infant' ? ` ${t('(baby)')}` : ''}</span>
                    {editing && <RoomPicker value={r.no} max={maxRoom} onChange={no => setPerson(g.id, no)} />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {shown.unplaced.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5">
          <p className="text-xs font-medium text-amber-800">{t('Not in a room yet')}</p>
          <ul className="mt-1 space-y-0.5">
            {shown.unplaced.map(g => (
              <li key={g.id} className="flex items-center justify-between gap-2 text-sm text-gray-700">
                <span className="min-w-0 break-words">{guestName(g, n(g), words)}</span>
                {editing && <RoomPicker value={null} max={maxRoom} onChange={no => setPerson(g.id, no)} />}
              </li>
            ))}
          </ul>
        </div>
      )}

      {editing && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={() => startEdit(true)} className="inline-flex items-center gap-1 text-xs text-primary-700 hover:underline"><Sparkles className="w-3.5 h-3.5" />{t('Suggest again')}</button>
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditing(null)} className="rounded-lg px-3 py-1.5 text-sm text-gray-600">{t('Cancel')}</button>
            <button type="button" disabled={saving} onClick={() => void save()} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{t('Save rooms')}
            </button>
          </div>
        </div>
      )}
    </div>
    {!editing && listsBlock}
    </div>
  )
}

/** Move a traveller: to a room, a new room, or out of every room. */
function RoomPicker({ value, max, onChange }: { value: number | null; max: number; onChange: (no: number | null) => void }) {
  const { t } = useI18n()
  return (
    <select aria-label={t('Room')} value={value ?? ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))} className="!w-28 shrink-0 rounded border border-gray-300 px-1.5 py-0.5 text-xs">
      <option value="">{t('No room')}</option>
      {Array.from({ length: max }, (_, i) => i + 1).map(no => <option key={no} value={no}>{t('Room {n}', { n: no })}</option>)}
      <option value={max + 1}>{t('New room')}</option>
    </select>
  )
}

/** One stay's list as a page of its own, to print. For the hotel, so in English. */
function printable(s: RoomingStay, d: Data, passports: boolean): string {
  const ids = d.rooms.flatMap(r => r.guests.map(g => g.id))
  const num = (p: Traveller) => ids.indexOf(p.id) + 1
  const unit = s.kind === 'cruise' ? 'Cabin' : 'Room'
  const rows = d.rooms.flatMap(r => r.guests.map((g, i) => `<tr${i === 0 ? ' class="first"' : ''}><td>${i === 0 ? `${unit} ${r.no}` : ''}</td><td>${i === 0 ? esc(ROOM_KIND_LABEL[r.kind]) : ''}</td><td>${esc(guestName(g, num(g)))}${g.passenger_type === 'child' ? ' (child)' : g.passenger_type === 'infant' ? ' (baby, cot)' : ''}</td>${passports ? `<td>${esc(g.nationality ?? '')}</td><td>${esc(g.passport_number ?? '')}</td><td>${esc(g.date_of_birth ?? '')}</td>` : ''}</tr>`)).join('')
  const asked = d.rooms.flatMap(r => r.guests).map(g => {
    const said = [g.meal_preference, g.mobility_requirements, g.special_requests].map(x => (x ?? '').trim()).filter(Boolean)
    return said.length ? `<li>${esc(guestName(g, num(g)))}: ${esc(said.join('; '))}</li>` : ''
  }).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>Rooming list: ${esc(s.name)}</title><style>
body{font-family:system-ui,sans-serif;color:#111;margin:32px}h1{font-size:20px;margin:0 0 6px}p.m{color:#444;margin:2px 0}
table{width:100%;border-collapse:collapse;font-size:13px;margin-top:16px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ddd}
th{color:#555;font-weight:600}tr.first td{border-top:2px solid #999}h2{font-size:15px;margin:20px 0 6px}footer{margin-top:24px;color:#666;font-size:12px}
</style></head><body><h1>Rooming list: ${esc(s.name)}</h1>
${d.booking.number ? `<p class="m">Our reference: ${esc(d.booking.number)}</p>` : ''}${s.confirmation ? `<p class="m">Your confirmation: ${esc(s.confirmation)}</p>` : ''}
<p class="m">${s.kind === 'cruise' ? 'Embarkation' : 'Check-in'}: ${esc(longDate(s.check_in))} · ${s.kind === 'cruise' ? 'Disembarkation' : 'Check-out'}: ${esc(longDate(s.check_out))} (${s.nights} night${s.nights === 1 ? '' : 's'})</p>
<table><thead><tr><th>${unit}</th><th>Type</th><th>Guest</th>${passports ? '<th>Nationality</th><th>Passport</th><th>Born</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
${asked ? `<h2>Requests</h2><ul>${asked}</ul>` : ''}${d.company ? `<footer>${esc(d.company)}</footer>` : ''}</body></html>`
}
