// ============================================
// The "pick a trip" list
// ============================================
// Seven screens (invoices, expenses, commissions, tasks, capacity, and the two
// record-a-payment pages) only need to let someone choose a trip. They used to
// call GET /api/itineraries, which returns every column of every trip and
// then reads every service line of every trip to work out a total none of
// them shows. GET /api/itineraries?view=picker returns these columns only and
// reads no service lines.
//
// The list is the union of what those screens read. total_cost is the stored
// column, exactly what they received before (they never used effective_total);
// `sale` is there because the payment pages take a sale off the total.

export const TRIP_PICKER_COLUMNS = [
  'id', 'itinerary_code', 'trip_name', 'client_name', 'client_email', 'status',
  'start_date', 'end_date', 'total_days', 'currency', 'total_cost', 'total_paid',
  'payment_status', 'sale',
] as const

export const TRIP_PICKER_SELECT = 'id, itinerary_code, trip_name, client_name, client_email, status, start_date, end_date, total_days, currency, total_cost, total_paid, payment_status, sale' as const

/** Where the picker screens load their trips from. */
export const TRIP_PICKER_URL = '/api/itineraries?view=picker'
