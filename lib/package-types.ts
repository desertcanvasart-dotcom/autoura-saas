// ============================================
// PACKAGE TYPE SYSTEM — Single Source of Truth
// ============================================
// The vocabulary lived inside components/PackageTypeSelector.tsx, a
// 'use client' file that mixes it with icons and colour classes — so server
// code (the pricing grid's completeness gate, its parse route, the save
// route) could not read it without dragging a client component into the
// server bundle. The DATA lives here now, plain; the component keeps the
// presentation and imports the data. Same structure as travel-ops-pro, so
// fixes port between the two without translation.

import { msg } from '@/lib/i18n/core'

export type PackageType =
  | 'day-trips'
  | 'tours-only'
  | 'land-package'
  | 'cruise-package'
  | 'cruise-land'
  | 'shore-excursions'

export interface PackageTypeIncludes {
  accommodation: boolean
  /** Usually sold with it. The trip's own choice wins (airportChoice). */
  airportTransfers: boolean
  internalTransfers: boolean
  tours: boolean
  meals: 'none' | 'optional' | 'per-hotel'
  /** The party may move to another city and sleep there. False for day
   *  trips and shore excursions: every day returns to the same base. */
  overnightMoves: boolean
  /** Where each day starts: the airport (arrival/departure transfers sold),
   *  the client's hotel, or the cruise ship's port. */
  startPoint: 'airport' | 'hotel' | 'port'
  /** A cruise is part of the product (its nights on board). */
  cruise: boolean
}

export interface PackageTypeConfig {
  slug: PackageType
  name: string
  description: string
  includes: PackageTypeIncludes
}

export const PACKAGE_TYPE_CONFIGS: PackageTypeConfig[] = [
  {
    slug: 'day-trips',
    name: msg('Day Trips'),
    description: msg('Day excursions from one base — every day returns there. No hotels sold.'),
    includes: { accommodation: false, airportTransfers: false, internalTransfers: true, tours: true, meals: 'optional', overnightMoves: false, startPoint: 'hotel', cruise: false },
  },
  {
    slug: 'tours-only',
    name: msg('Tours Only'),
    description: msg('A touring programme that can move between cities. Client arranges own hotels.'),
    includes: { accommodation: false, airportTransfers: false, internalTransfers: true, tours: true, meals: 'optional', overnightMoves: true, startPoint: 'hotel', cruise: false },
  },
  {
    slug: 'land-package',
    name: msg('Land Package'),
    description: msg('Hotels, tours and transfers between cities.'),
    includes: { accommodation: true, airportTransfers: true, internalTransfers: true, tours: true, meals: 'per-hotel', overnightMoves: true, startPoint: 'airport', cruise: false },
  },
  {
    slug: 'cruise-package',
    name: msg('Cruise Only'),
    description: msg('Nile cruise with its sightseeing and transfers. Every night on board, no hotels.'),
    includes: { accommodation: false, airportTransfers: false, internalTransfers: true, tours: true, meals: 'per-hotel', overnightMoves: true, startPoint: 'port', cruise: true },
  },
  {
    slug: 'cruise-land',
    name: msg('Cruise + Land'),
    description: msg('Nile cruise combined with hotels and land tours.'),
    includes: { accommodation: true, airportTransfers: true, internalTransfers: true, tours: true, meals: 'per-hotel', overnightMoves: true, startPoint: 'airport', cruise: true },
  },
  {
    slug: 'shore-excursions',
    name: msg('Shore Excursions'),
    description: msg('Port-based day tours for cruise ship passengers.'),
    includes: { accommodation: false, airportTransfers: false, internalTransfers: true, tours: true, meals: 'optional', overnightMoves: false, startPoint: 'port', cruise: false },
  },
]

// ============================================
// The airport is the trip's choice, not the package's
// ============================================
// Airport transfers used to come with the package, and only packages with
// hotels had them: a day tour ending at the airport fitted none, and its
// transfer was taken out without a word (ITN-S-2026-8417, 2026-12-08). Any
// package can now have a pick-up, a drop-off, both or neither. Full Package
// was Land Package with both, so it is retired (migration 516).

export interface AirportChoice { pickup: boolean; dropoff: boolean }

export const DEFAULT_PACKAGE: PackageType = 'land-package'

/** The package a saved or sent value means. Full Package, and nothing at all
 *  (older trips), are Land Package; another value is kept as it is. */
export function packageTypeOf(value: unknown): PackageType {
  return typeof value === 'string' && value && value !== 'full-package' ? (value as PackageType) : DEFAULT_PACKAGE
}

/** Its definition; a value that is no package of the grid's reads as Land Package. */
export function packageConfig(value: unknown): PackageTypeConfig {
  const slug = packageTypeOf(value)
  return PACKAGE_TYPE_CONFIGS.find(p => p.slug === slug) ?? PACKAGE_TYPE_CONFIGS.find(p => p.slug === DEFAULT_PACKAGE)!
}

/** Nights on a ship may be sold. A package with hotels may carry a cruise the
 *  text names; Cruise Only sells the ship and no hotel. */
export const sellsCruise = (pkg: PackageTypeConfig): boolean => pkg.includes.accommodation || pkg.includes.cruise

/** The trip's airport pick-up and drop-off; one not chosen is as the package usually has it. */
export function airportChoice(trip: { packageType?: unknown; airportPickup?: boolean | null; airportDropoff?: boolean | null }): AirportChoice {
  const usual = packageConfig(trip.packageType).includes.airportTransfers
  return { pickup: trip.airportPickup ?? usual, dropoff: trip.airportDropoff ?? usual }
}

/** The package as this trip sells it: its own includes, with the airport as chosen. */
export function packageSold(value: unknown, airport: AirportChoice): PackageTypeConfig {
  const pkg = packageConfig(value)
  return { ...pkg, includes: { ...pkg.includes, airportTransfers: airport.pickup || airport.dropoff } }
}

/**
 * Get the AI prompt instructions based on package type
 * This tells the AI what to include/exclude when generating the itinerary
 */
export function getPackageTypeInstructions(packageType: PackageType): string {
  const pkg = PACKAGE_TYPE_CONFIGS.find(p => p.slug === packageType)
  if (!pkg) return ''

  const instructions: string[] = []

  // Accommodation instructions
  if (pkg.includes.cruise && !pkg.includes.accommodation) {
    instructions.push('- INCLUDE the Nile cruise for every night; DO NOT include any hotels')
  } else if (pkg.includes.accommodation) {
    instructions.push('- INCLUDE accommodation/hotels for each night of the trip')
    instructions.push('- Suggest appropriate hotels based on the tier (Budget/Standard/Deluxe/Luxury)')
  } else {
    instructions.push('- DO NOT include any accommodation or hotels')
    instructions.push('- The client is arranging their own accommodation')
  }

  // Airport transfer instructions
  if (pkg.includes.airportTransfers) {
    instructions.push('- INCLUDE airport pickup on arrival day')
    instructions.push('- INCLUDE airport dropoff on departure day')
  } else {
    instructions.push('- DO NOT include airport transfers')
    if (packageType === 'shore-excursions') {
      instructions.push('- Pickup and dropoff is at the cruise ship terminal/port')
    }
  }

  // Internal transfers
  if (pkg.includes.internalTransfers) {
    instructions.push('- INCLUDE internal transfers between cities/sites')
  }

  // Tours
  if (pkg.includes.tours) {
    instructions.push('- INCLUDE tours and activities as discussed')
  }

  // Meals
  if (pkg.includes.meals === 'per-hotel') {
    instructions.push('- Meals are typically included with hotel (breakfast) or during tours (lunch)')
  } else if (pkg.includes.meals === 'optional') {
    instructions.push('- Meals are optional - only include if specifically discussed')
  }

  return `
## Package Type: ${pkg.name}
${pkg.description}

### What to Include/Exclude:
${instructions.join('\n')}
`
}

/**
 * Get a summary of what's included for display purposes
 */
export function getPackageTypeSummary(packageType: PackageType): {
  name: string
  includes: string[]
  excludes: string[]
} {
  const pkg = PACKAGE_TYPE_CONFIGS.find(p => p.slug === packageType)
  if (!pkg) {
    return { name: 'Unknown', includes: [], excludes: [] }
  }

  const includes: string[] = []
  const excludes: string[] = []

  if (pkg.includes.accommodation) {
    includes.push('Hotels/Accommodation')
  } else {
    excludes.push('Hotels/Accommodation')
  }
  if (pkg.includes.cruise) includes.push('Nile Cruise')

  if (pkg.includes.airportTransfers) {
    includes.push('Airport Transfers')
  } else {
    excludes.push('Airport Transfers')
  }

  if (pkg.includes.internalTransfers) {
    includes.push('Internal Transfers')
  }

  if (pkg.includes.tours) {
    includes.push('Tours & Activities')
  }

  return {
    name: pkg.name,
    includes,
    excludes
  }
}

/**
 * Validate if a package type is valid
 */
export function isValidPackageType(type: string): type is PackageType {
  return PACKAGE_TYPE_CONFIGS.some(p => p.slug === type)
}