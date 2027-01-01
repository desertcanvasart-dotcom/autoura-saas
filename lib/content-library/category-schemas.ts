// =====================================================
// CONTENT LIBRARY - CATEGORY-SPECIFIC SCHEMAS
// =====================================================
// 📁 COPY TO: lib/content-library/category-schemas.ts
// =====================================================

import { msg } from '@/lib/i18n/core'

export type FieldType = 
  | 'text' 
  | 'textarea' 
  | 'number' 
  | 'select' 
  | 'multi-select' 
  | 'checkboxes' 
  | 'boolean' 
  | 'time' 
  | 'rating'
  | 'list'

export interface FieldOption {
  value: string
  label: string
}

export interface CategoryField {
  name: string
  type: FieldType
  label: string
  placeholder?: string
  required?: boolean
  options?: string[] | FieldOption[]
  max?: number // For rating type
  min?: number // For number type
  helpText?: string
}

export interface CategorySchema {
  slug: string
  label: string
  icon: string
  fields: CategoryField[]
  tierConfig: {
    showInclusions: boolean
    showHighlights: boolean
    customFields?: CategoryField[] // Additional tier-specific fields
  }
}

// =====================================================
// CATEGORY SCHEMAS
// =====================================================

export const CATEGORY_SCHEMAS: Record<string, CategorySchema> = {
  // ---------------------------------------------------
  // SITES & ATTRACTIONS
  // ---------------------------------------------------
  'sites-attractions': {
    slug: 'sites-attractions',
    label: msg('Sites & Attractions'),
    icon: 'Landmark',
    fields: [
      { 
        name: 'duration', 
        type: 'text', 
        label: msg('Typical Duration'),
        placeholder: msg('e.g., 2-3 hours'),
        helpText: msg('How long visitors typically spend here')
      },
      { 
        name: 'best_time', 
        type: 'select', 
        label: msg('Best Time to Visit'),
        options: [msg('Early Morning'), msg('Morning'), msg('Afternoon'), msg('Late Afternoon'), msg('Sunset'), msg('Any Time')]
      },
      { 
        name: 'accessibility', 
        type: 'select', 
        label: msg('Accessibility Level'),
        options: [msg('Easy (fully accessible)'), msg('Moderate (some walking)'), msg('Challenging (stairs/terrain)'), msg('Difficult (significant physical effort)')]
      },
      { 
        name: 'photography', 
        type: 'boolean', 
        label: msg('Photography Allowed')
      },
      { 
        name: 'ticket_required', 
        type: 'boolean', 
        label: msg('Separate Ticket Required')
      },
      {
        name: 'highlights_nearby',
        type: 'list',
        label: msg('Nearby Attractions'),
        placeholder: msg('Add nearby site...'),
        helpText: msg('Other attractions that can be combined with this visit')
      }
    ],
    tierConfig: {
      showInclusions: false, // REMOVED as requested
      showHighlights: true
    }
  },

  // ---------------------------------------------------
  // HOTELS & ACCOMMODATIONS
  // ---------------------------------------------------
  'hotels-accommodations': {
    slug: 'hotels-accommodations',
    label: msg('Hotels & Accommodations'),
    icon: 'Hotel',
    fields: [
      { 
        name: 'star_rating', 
        type: 'rating', 
        label: msg('Star Rating'),
        max: 5
      },
      { 
        name: 'hotel_type', 
        type: 'select', 
        label: msg('Property Type'),
        options: [msg('Hotel'), msg('Resort'), msg('Boutique Hotel'), msg('Heritage Hotel'), msg('Lodge'), msg('Camp'), msg('Eco-Lodge')]
      },
      { 
        name: 'room_types', 
        type: 'multi-select', 
        label: msg('Room Types Available'),
        options: [msg('Standard'), msg('Superior'), msg('Deluxe'), msg('Junior Suite'), msg('Suite'), msg('Royal Suite'), msg('Presidential'), msg('Villa')]
      },
      { 
        name: 'amenities', 
        type: 'checkboxes', 
        label: msg('Hotel Amenities'),
        options: [msg('Pool'), msg('Spa'), msg('Gym'), msg('Restaurant'), msg('Bar'), msg('Room Service'), msg('WiFi'), msg('Parking'), msg('Shuttle'), msg('Concierge'), msg('Business Center'), msg('Kids Club')]
      },
      { 
        name: 'room_amenities', 
        type: 'checkboxes', 
        label: msg('Room Features'),
        options: [msg('A/C'), msg('Minibar'), msg('Safe'), msg('Balcony'), msg('Sea View'), msg('Nile View'), msg('Pyramid View'), msg('City View'), msg('Bathtub'), msg('Rain Shower')]
      },
      { 
        name: 'check_in', 
        type: 'time', 
        label: msg('Check-in Time')
      },
      { 
        name: 'check_out', 
        type: 'time', 
        label: msg('Check-out Time')
      },
      { 
        name: 'breakfast_included', 
        type: 'boolean', 
        label: msg('Breakfast Typically Included')
      },
      {
        name: 'distance_landmarks',
        type: 'textarea',
        label: msg('Distance to Key Landmarks'),
        placeholder: msg('e.g., 5 min from Pyramids, 20 min from Cairo Airport...'),
        helpText: msg('Useful distances for itinerary planning')
      }
    ],
    tierConfig: {
      showInclusions: true,
      showHighlights: true
    }
  },

  // ---------------------------------------------------
  // EXPERIENCES & ACTIVITIES
  // ---------------------------------------------------
  'experiences-activities': {
    slug: 'experiences-activities',
    label: msg('Experiences & Activities'),
    icon: 'Sparkles',
    fields: [
      { 
        name: 'duration', 
        type: 'text', 
        label: msg('Duration'),
        placeholder: msg('e.g., 2 hours, Half day, Full day')
      },
      { 
        name: 'activity_type', 
        type: 'select', 
        label: msg('Activity Type'),
        options: [msg('Cultural'), msg('Adventure'), msg('Relaxation'), msg('Water Sports'), msg('Desert Safari'), msg('Dining Experience'), msg('Entertainment'), msg('Workshop/Class'), msg('Photography'), msg('Wellness')]
      },
      { 
        name: 'physical_level', 
        type: 'select', 
        label: msg('Physical Difficulty'),
        options: [msg('Easy (suitable for all)'), msg('Moderate (some activity required)'), msg('Active (good fitness needed)'), msg('Challenging (high fitness required)')]
      },
      { 
        name: 'age_requirement', 
        type: 'text', 
        label: msg('Age Requirements'),
        placeholder: msg('e.g., All ages, 8+, Adults only'),
        helpText: msg('Minimum age or restrictions')
      },
      { 
        name: 'group_size', 
        type: 'select', 
        label: msg('Group Size'),
        options: [msg('Private'), msg('Small Group (2-8)'), msg('Medium Group (9-15)'), msg('Large Group (16+)'), msg('Flexible')]
      },
      { 
        name: 'best_time', 
        type: 'select', 
        label: msg('Best Time'),
        options: [msg('Sunrise'), msg('Morning'), msg('Afternoon'), msg('Sunset'), msg('Evening'), msg('Night'), msg('Any Time')]
      },
      {
        name: 'what_to_bring',
        type: 'list',
        label: msg('What to Bring'),
        placeholder: msg('Add item...'),
        helpText: msg('Items guests should bring for this activity')
      },
      {
        name: 'not_suitable_for',
        type: 'list',
        label: msg('Not Suitable For'),
        placeholder: msg('Add restriction...'),
        helpText: msg('e.g., People with back problems, Pregnant women')
      }
    ],
    tierConfig: {
      showInclusions: true,
      showHighlights: true,
      customFields: [
        {
          name: 'whats_included',
          type: 'list',
          label: msg('What\'s Included'),
          placeholder: msg('Add inclusion...')
        }
      ]
    }
  },

  // ---------------------------------------------------
  // RESTAURANTS & DINING
  // ---------------------------------------------------
  'restaurants-dining': {
    slug: 'restaurants-dining',
    label: msg('Restaurants & Dining'),
    icon: 'UtensilsCrossed',
    fields: [
      { 
        name: 'cuisine_type', 
        type: 'multi-select', 
        label: msg('Cuisine Type'),
        options: [msg('Egyptian'), msg('Mediterranean'), msg('Middle Eastern'), msg('Italian'), msg('French'), msg('Asian'), msg('International'), msg('Seafood'), msg('Steakhouse'), msg('Vegetarian')]
      },
      { 
        name: 'meal_types', 
        type: 'checkboxes', 
        label: msg('Meals Served'),
        options: [msg('Breakfast'), msg('Brunch'), msg('Lunch'), msg('Dinner'), msg('All Day')]
      },
      { 
        name: 'restaurant_type', 
        type: 'select', 
        label: msg('Restaurant Type'),
        options: [msg('Fine Dining'), msg('Casual Dining'), msg('Café'), msg('Rooftop'), msg('Waterfront'), msg('Hotel Restaurant'), msg('Local/Traditional'), msg('Buffet')]
      },
      { 
        name: 'dress_code', 
        type: 'select', 
        label: msg('Dress Code'),
        options: [msg('Casual'), msg('Smart Casual'), msg('Business Casual'), msg('Formal')]
      },
      { 
        name: 'price_range', 
        type: 'select', 
        label: msg('Price Range'),
        options: [msg('$ Budget'), msg('$$ Moderate'), msg('$$$ Upscale'), msg('$$$$ Fine Dining')]
      },
      { 
        name: 'dietary_options', 
        type: 'checkboxes', 
        label: msg('Dietary Options'),
        options: [msg('Vegetarian'), msg('Vegan'), msg('Halal'), msg('Gluten-Free'), msg('Kosher'), msg('Dairy-Free')]
      },
      { 
        name: 'reservations', 
        type: 'select', 
        label: msg('Reservations'),
        options: [msg('Required'), msg('Recommended'), msg('Not Needed'), msg('Walk-in Only')]
      },
      { 
        name: 'alcohol_served', 
        type: 'boolean', 
        label: msg('Alcohol Served')
      },
      {
        name: 'signature_dishes',
        type: 'list',
        label: msg('Signature Dishes'),
        placeholder: msg('Add dish...'),
        helpText: msg('Recommended dishes to highlight')
      },
      {
        name: 'average_meal_time',
        type: 'text',
        label: msg('Average Meal Duration'),
        placeholder: msg('e.g., 1-1.5 hours')
      }
    ],
    tierConfig: {
      showInclusions: false,
      showHighlights: true
    }
  },

  // ---------------------------------------------------
  // CRUISES
  // ---------------------------------------------------
  'cruises': {
    slug: 'cruises',
    label: msg('Cruises'),
    icon: 'Ship',
    fields: [
      { 
        name: 'cruise_operator', 
        type: 'text', 
        label: msg('Cruise Operator'),
        placeholder: msg('e.g., Oberoi, Sonesta, Sanctuary')
      },
      { 
        name: 'cruise_type', 
        type: 'select', 
        label: msg('Cruise Type'),
        options: [msg('Nile Cruise'), msg('Lake Nasser Cruise'), msg('Dahabiya'), msg('Felucca')]
      },
      { 
        name: 'route', 
        type: 'select', 
        label: msg('Route'),
        options: [msg('Luxor to Aswan'), msg('Aswan to Luxor'), msg('Round Trip (Luxor)'), msg('Round Trip (Aswan)'), msg('Abu Simbel (Lake Nasser)')]
      },
      { 
        name: 'duration_nights', 
        type: 'number', 
        label: msg('Duration (Nights)'),
        min: 1,
        max: 14
      },
      { 
        name: 'cabin_types', 
        type: 'multi-select', 
        label: msg('Cabin Types'),
        options: [msg('Standard'), msg('Deluxe'), msg('Junior Suite'), msg('Suite'), msg('Royal Suite'), msg('Presidential')]
      },
      { 
        name: 'deck_info', 
        type: 'multi-select', 
        label: msg('Deck Options'),
        options: [msg('Main Deck'), msg('Upper Deck'), msg('Sun Deck'), msg('Promenade Deck')]
      },
      { 
        name: 'amenities', 
        type: 'checkboxes', 
        label: msg('Onboard Amenities'),
        options: [msg('Pool'), msg('Sun Deck'), msg('Spa'), msg('Gym'), msg('Restaurant'), msg('Bar'), msg('Entertainment'), msg('WiFi'), msg('Laundry'), msg('Gift Shop')]
      },
      { 
        name: 'departure_days', 
        type: 'checkboxes', 
        label: msg('Departure Days'),
        options: [msg('Mon'), msg('Tue'), msg('Wed'), msg('Thu'), msg('Fri'), msg('Sat'), msg('Sun')]
      },
      {
        name: 'included_excursions',
        type: 'list',
        label: msg('Included Excursions'),
        placeholder: msg('Add excursion...'),
        helpText: msg('Sites visited during the cruise')
      },
      { 
        name: 'full_board', 
        type: 'boolean', 
        label: msg('Full Board Included')
      }
    ],
    tierConfig: {
      showInclusions: true,
      showHighlights: true
    }
  },

  // ---------------------------------------------------
  // TRANSFERS & TRANSPORTATION
  // ---------------------------------------------------
  'transfers-transportation': {
    slug: 'transfers-transportation',
    label: msg('Transfers & Transportation'),
    icon: 'Car',
    fields: [
      { 
        name: 'transfer_type', 
        type: 'select', 
        label: msg('Transfer Type'),
        options: [msg('Airport Transfer'), msg('Hotel Transfer'), msg('Inter-city'), msg('Day Trip'), msg('Train Station')]
      },
      { 
        name: 'vehicle_types', 
        type: 'multi-select', 
        label: msg('Vehicle Types Available'),
        options: [msg('Sedan'), msg('SUV'), msg('Minivan 7-seat'), msg('Van 10-seat'), msg('Minibus 15-seat'), msg('Bus 25+'), msg('Luxury'), msg('4x4')]
      },
      { 
        name: 'features', 
        type: 'checkboxes', 
        label: msg('Vehicle Features'),
        options: [msg('A/C'), msg('WiFi'), msg('Water'), msg('Child Seat'), msg('Wheelchair Access'), msg('USB Charging')]
      },
      { 
        name: 'driver_speaks', 
        type: 'multi-select', 
        label: msg('Driver Languages'),
        options: [msg('English'), msg('Arabic'), msg('French'), msg('Spanish'), msg('German'), msg('Italian')]
      },
      { 
        name: 'meet_greet', 
        type: 'boolean', 
        label: msg('Meet & Greet Available')
      },
      { 
        name: 'estimated_duration', 
        type: 'text', 
        label: msg('Estimated Duration'),
        placeholder: msg('e.g., 45 minutes')
      }
    ],
    tierConfig: {
      showInclusions: true,
      showHighlights: false
    }
  },

  // ---------------------------------------------------
  // DAY STRUCTURES
  // ---------------------------------------------------
  'day-structures': {
    slug: 'day-structures',
    label: msg('Day Structures'),
    icon: 'Calendar',
    fields: [
      { 
        name: 'structure_type', 
        type: 'select', 
        label: msg('Structure Type'),
        options: [msg('Full Day'), msg('Half Day (Morning)'), msg('Half Day (Afternoon)'), msg('Evening'), msg('Arrival Day'), msg('Departure Day'), msg('Free Day'), msg('Travel Day')]
      },
      { 
        name: 'typical_start', 
        type: 'time', 
        label: msg('Typical Start Time')
      },
      { 
        name: 'typical_end', 
        type: 'time', 
        label: msg('Typical End Time')
      },
      {
        name: 'time_slots',
        type: 'list',
        label: msg('Time Slots'),
        placeholder: msg('Add time slot (e.g., "08:00 - Breakfast at hotel")...'),
        helpText: msg('Define the flow of the day')
      }
    ],
    tierConfig: {
      showInclusions: false,
      showHighlights: false
    }
  },

  // ---------------------------------------------------
  // PHRASES & EXPRESSIONS
  // ---------------------------------------------------
  'phrases-expressions': {
    slug: 'phrases-expressions',
    label: msg('Phrases & Expressions'),
    icon: 'MessageSquare',
    fields: [
      { 
        name: 'phrase_type', 
        type: 'select', 
        label: msg('Phrase Type'),
        options: [msg('Greeting'), msg('Welcome Message'), msg('Day Opening'), msg('Day Closing'), msg('Transfer Description'), msg('Meal Description'), msg('Sign-off'), msg('Thank You'), msg('Special Occasion')]
      },
      { 
        name: 'use_context', 
        type: 'multi-select', 
        label: msg('Where to Use'),
        options: [msg('Itinerary'), msg('Email'), msg('WhatsApp'), msg('Quote'), msg('Invoice')]
      },
      { 
        name: 'tone', 
        type: 'select', 
        label: msg('Tone'),
        options: [msg('Formal'), msg('Professional'), msg('Warm'), msg('Casual'), msg('Enthusiastic'), msg('Luxurious')]
      }
    ],
    tierConfig: {
      showInclusions: false,
      showHighlights: false
    }
  }
}

// =====================================================
// HELPER FUNCTIONS
// =====================================================

/**
 * Get schema by category slug
 */
export function getCategorySchema(slug: string): CategorySchema | null {
  return CATEGORY_SCHEMAS[slug] || null
}

/**
 * Get schema by category ID (fetches from DB then matches)
 */
export function getSchemaBySlug(categorySlug: string): CategorySchema | null {
  // Normalize slug (handle variations)
  const normalizedSlug = categorySlug.toLowerCase().replace(/\s+/g, '-')
  
  // Direct match
  if (CATEGORY_SCHEMAS[normalizedSlug]) {
    return CATEGORY_SCHEMAS[normalizedSlug]
  }
  
  // Try to find by partial match
  const matchingKey = Object.keys(CATEGORY_SCHEMAS).find(key => 
    normalizedSlug.includes(key) || key.includes(normalizedSlug)
  )
  
  return matchingKey ? CATEGORY_SCHEMAS[matchingKey] : null
}

/**
 * Get all category slugs
 */
export function getAllCategorySlugs(): string[] {
  return Object.keys(CATEGORY_SCHEMAS)
}

/**
 * Get default metadata for a category
 */
export function getDefaultMetadata(slug: string): Record<string, unknown> {
  const schema = getCategorySchema(slug)
  if (!schema) return {}
  
  const defaults: Record<string, unknown> = {}
  
  schema.fields.forEach(field => {
    switch (field.type) {
      case 'boolean':
        defaults[field.name] = false
        break
      case 'checkboxes':
      case 'multi-select':
      case 'list':
        defaults[field.name] = []
        break
      case 'number':
        defaults[field.name] = field.min || 0
        break
      case 'rating':
        defaults[field.name] = 0
        break
      default:
        defaults[field.name] = ''
    }
  })
  
  return defaults
}