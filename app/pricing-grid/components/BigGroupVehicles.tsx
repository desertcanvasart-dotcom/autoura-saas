'use client'

import { useState } from 'react'
import type { RateOption, SelectedItem } from '../types'
import { optionItems } from '../lib/option-item'
import { isNoVehicle, MAX_VEHICLES, seatsOf, severalOf, vehicleChoices, vehicleCount } from '@/lib/pricing/route-vehicles'

/**
 * A group no vehicle on the route seats: staff say which vehicle and how many
 * (owner, 2026-12-29). Shown under the route until they do, and after, to
 * change it.
 */
export default function BigGroupVehicles({ item, routes, pax, priceOf, onChange }: {
  item: SelectedItem
  /** Every transport option: the route's vehicles are found by its id. */
  routes: RateOption[]
  pax: number
  priceOf: (o: RateOption) => string
  onChange: (item: SelectedItem) => void
}) {
  const chosen = vehicleCount(item.rateId)
  const vehicles = routes.filter(o => !o.on_request && o.id.split('__')[0] === item.rateId.split('__')[0])
  const choices = vehicleChoices(vehicles, pax)
  const [vehicleId, setVehicleId] = useState('')
  const [typed, setTyped] = useState('')
  if (!isNoVehicle(item.rateId) && chosen.count < 2) return null
  if (choices.length === 0) {
    return <p className="text-xs text-red-700">No vehicle seats {pax} people on this route. Add one in Rates, Transportation.</p>
  }
  const current = choices.find(c => c.vehicle.id === (vehicleId || chosen.id)) ?? choices[0]
  const started = !vehicleId && !typed && !isNoVehicle(item.rateId)
  const count = Number(typed) || (started ? chosen.count : current.fewest)
  const tooFew = count < current.fewest
  const use = severalOf(current.vehicle, count)
  const same = use.id === item.rateId
  const label = (o: RateOption) => `${o.name.split(' (')[0]}, ${seatsOf(o)} people`

  return (
    <div role="group" aria-label="Vehicles for this group" className={`mt-1 rounded border px-2 py-1.5 text-xs ${isNoVehicle(item.rateId) ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-gray-200 bg-white text-gray-700'}`}>
      <p className="mb-1">
        {isNoVehicle(item.rateId)
          ? <>Not priced: no vehicle seats {pax} people on this route. Choose the vehicle and how many.</>
          : <>No single vehicle seats {pax} people on this route.</>}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="number" min={current.fewest} max={MAX_VEHICLES} value={typed || String(count)}
          onChange={e => setTyped(e.target.value)} aria-label="How many vehicles"
          className="w-14 rounded border border-gray-300 bg-white px-1.5 py-0.5"
        />
        <span>×</span>
        <select value={current.vehicle.id} onChange={e => { setVehicleId(e.target.value); setTyped('') }} aria-label="Vehicle"
          className="rounded border border-gray-300 bg-white px-1.5 py-0.5">
          {choices.map(c => <option key={c.vehicle.id} value={c.vehicle.id}>{label(c.vehicle)}</option>)}
        </select>
        <button type="button" disabled={tooFew || count > MAX_VEHICLES || same} onClick={() => { onChange(optionItems('route', use)[0]); setVehicleId(''); setTyped('') }}
          className="rounded bg-primary-600 px-2 py-0.5 font-medium text-white disabled:opacity-50">
          {same ? 'In use' : `Use, ${priceOf(use)}`}
        </button>
        {tooFew && <span className="text-red-700">{count} seat{count === 1 ? 's' : ''} only {seatsOf(current.vehicle) * count}</span>}
      </div>
    </div>
  )
}
