// ============================================
// Expense categories, and which suppliers each one is paid to
// ============================================
// One list for every expense form (the itinerary's Add Expense, the Expenses
// page). `supplierTypes` are supplier-type BEHAVIOURS (lib/vocabulary): the
// form lists the agency's suppliers that fill one of those roles — its
// restaurants for a meal, its hotels for accommodation — instead of a blank
// name box. Categories with none (tips, fuel, office…) keep free text.
//
// The stored values are the ones the forms always saved; migration 395 lets
// the database accept all of them. The icon is display only, never stored.

import { msg } from '@/lib/i18n/core'
import {
  UserRound,
  Car,
  Hotel,
  Ship,
  Bus,
  PlaneTakeoff,
  Ticket,
  UtensilsCrossed,
  Compass,
  Plane,
  ConciergeBell,
  Luggage,
  Banknote,
  ClipboardList,
  Milestone,
  SquareParking,
  Fuel,
  Building2,
  Megaphone,
  Laptop,
  Package,
  type LucideIcon,
} from 'lucide-react'

export interface ExpenseCategory {
  value: string
  label: string
  /** Line icon (lucide-react) shown beside the category. */
  icon: LucideIcon
  supplierTypes: string[]
  /** An office cost. Kept only so old entries still show; no form offers it (no office expenses in Autoura, owner 2026-12-18). */
  overhead?: boolean
}

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  { value: 'guide', label: msg('Tour Guide'), icon: UserRound, supplierTypes: ['guide'] },
  { value: 'driver', label: msg('Driver'), icon: Car, supplierTypes: ['driver', 'transport_company'] },
  { value: 'hotel', label: msg('Hotel/Accommodation'), icon: Hotel, supplierTypes: ['hotel'] },
  { value: 'cruise', label: msg('Nile Cruise'), icon: Ship, supplierTypes: ['cruise'] },
  { value: 'transportation', label: msg('Transportation'), icon: Bus, supplierTypes: ['transport_company', 'driver', 'train_operator'] },
  { value: 'flights', label: msg('Flights'), icon: PlaneTakeoff, supplierTypes: ['airline'] },
  { value: 'entrance', label: msg('Entrance Fees'), icon: Ticket, supplierTypes: ['attraction', 'activity_provider'] },
  { value: 'meal', label: msg('Meals'), icon: UtensilsCrossed, supplierTypes: ['restaurant'] },
  { value: 'activity', label: msg('Activities & Tours'), icon: Compass, supplierTypes: ['activity_provider', 'tour_operator'] },
  { value: 'airport_staff', label: msg('Airport Staff'), icon: Plane, supplierTypes: ['ground_handler'] },
  { value: 'hotel_staff', label: msg('Hotel Staff'), icon: ConciergeBell, supplierTypes: ['hotel'] },
  { value: 'ground_handler', label: msg('Ground Handler'), icon: Luggage, supplierTypes: ['ground_handler'] },
  { value: 'tipping', label: msg('Tipping'), icon: Banknote, supplierTypes: [] },
  { value: 'permits', label: msg('Permits/Permissions'), icon: ClipboardList, supplierTypes: [] },
  { value: 'toll', label: msg('Toll Fees'), icon: Milestone, supplierTypes: [] },
  { value: 'parking', label: msg('Parking'), icon: SquareParking, supplierTypes: [] },
  { value: 'fuel', label: msg('Fuel'), icon: Fuel, supplierTypes: [] },
  { value: 'office', label: msg('Office Expenses'), icon: Building2, supplierTypes: [], overhead: true },
  { value: 'marketing', label: msg('Marketing'), icon: Megaphone, supplierTypes: [], overhead: true },
  { value: 'software', label: msg('Software/Subscriptions'), icon: Laptop, supplierTypes: [], overhead: true },
  { value: 'other', label: msg('Other'), icon: Package, supplierTypes: [] },
]

/** The trip-related categories (the itinerary's Add Expense). */
export const TRIP_EXPENSE_CATEGORIES = EXPENSE_CATEGORIES.filter(c => !c.overhead)

export function expenseCategory(value: string): ExpenseCategory | undefined {
  return EXPENSE_CATEGORIES.find(c => c.value === value)
}

/** The supplier-type behaviours whose suppliers an expense of this category is paid to. */
export function supplierTypesForCategory(value: string): string[] {
  return expenseCategory(value)?.supplierTypes ?? []
}
