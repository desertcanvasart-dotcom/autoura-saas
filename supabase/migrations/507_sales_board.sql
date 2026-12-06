-- ============================================================================
-- 507: the sales board: one case per trip request
-- (docs/plans/SALES-BOARD.md, stage B; owner, 2026-12-07)
-- ============================================================================
-- Leads, quotes and bookings are three lists, and nobody can close an enquiry
-- with a reason. A sales case is one trip request, from the first message to
-- the finished trip.
--
-- 1. tenants.sales_board_enabled (Travel2Egypt first) and working_hours, which
--    decide when a waiting customer is late.
-- 2. `lost_reason`: each company's own list of reasons (vocabulary).
--    seed_tenant_vocabulary is redefined in full (380's blocks verbatim plus
--    this one): the preset lives in one place, and this is now that place.
-- 3. sales_cases and sales_case_history. The COLUMN a case is in is never
--    stored: lib/sales/stage.ts works it out from the quote, the booking and
--    the messages, so the board cannot disagree with them.
-- 4. Cases open and fill by themselves, in the database, whichever route a
--    lead, form, message, quote or booking came in by:
--      * a client has at most one request without a booking; further messages,
--        forms, quotes and the booking join it;
--      * after a booking, messages belong to that trip; a new form, concierge
--        brief, quote or "New request" opens a new case;
--      * a customer who writes again reopens a LOST case. "Not an enquiry"
--        stays closed to messages, and reopens on a form, quote or booking;
--      * partner (B2B) trips and blocked people have none.
--    Every company gets cases, so switching the board on shows a full one.
--    A fault here must never stop a booking or a message being saved: the
--    triggers warn and carry on, and fill_sales_cases() repairs nightly.
-- 5. sales_board_cards(): what the board reads, in one query.
-- 6. The last 60 days, plus live quotes and bookings, are filled in.
--
-- Idempotent: safe to re-run.
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------- 1. switches

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS sales_board_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS working_hours JSONB;
COMMENT ON COLUMN public.tenants.working_hours IS
  '{"days":[0..6, 0 = Sunday],"start":"HH:MM","end":"HH:MM"} in tenants.timezone. NULL = every day 09:00 to 18:00 (lib/sales/working-hours.ts).';

-- ------------------------------------------------------------ 2. lost reasons

ALTER TABLE tenant_vocabularies DROP CONSTRAINT IF EXISTS tenant_vocabularies_kind_check;
ALTER TABLE tenant_vocabularies ADD CONSTRAINT tenant_vocabularies_kind_check
  CHECK (kind IN (
    'tier', 'supplier_type', 'board_basis', 'vehicle_type',
    'cruise_cabin', 'sleeper_cabin', 'meal_type', 'hotel_property_type',
    'train_class', 'attraction_category', 'attraction_fee_type', 'tipping_role',
    'tipping_context', 'tipping_unit', 'transport_service_type', 'flight_type',
    'flight_cabin', 'flight_frequency', 'airport_service_type', 'hotel_service_type',
    'cuisine_type', 'restaurant_type', 'dietary_option', 'activity_category',
    'activity_type', 'activity_duration', 'activity_unit', 'guide_grade',
    'guide_duration', 'guide_language', 'rate_season', 'airline', 'hotel_supplement', 'airport_direction', 'activity_pricing_type',
    'tour_type', 'tour_physical_level', 'tour_best_for', 'tour_theme',
    'guide_mode', 'lost_reason'
  ));

CREATE OR REPLACE FUNCTION seed_tenant_vocabulary(p_tenant UUID, p_kind TEXT DEFAULT NULL)
RETURNS INTEGER AS $$
DECLARE
  inserted INTEGER := 0;
  n INTEGER;
BEGIN
  IF p_kind IS NULL OR p_kind = 'tier' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, description, rank) VALUES
      (p_tenant, 'tier', 'budget',   'Budget',   'Cost-effective options',    1),
      (p_tenant, 'tier', 'standard', 'Standard', 'Comfortable mid-range',     2),
      (p_tenant, 'tier', 'deluxe',   'Deluxe',   'Superior quality',          3),
      (p_tenant, 'tier', 'luxury',   'Luxury',   'Top-tier VIP experience',   4)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'supplier_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, behavior, rank) VALUES
      (p_tenant, 'supplier_type', 'hotel',             'Hotel',             'hotel',             1),
      (p_tenant, 'supplier_type', 'transport_company', 'Transport Company', 'transport_company', 2),
      (p_tenant, 'supplier_type', 'airline',           'Airline',           'airline',           3),
      (p_tenant, 'supplier_type', 'train_operator',    'Train Operator',    'train_operator',    4),
      (p_tenant, 'supplier_type', 'driver',            'Driver',            'driver',            5),
      (p_tenant, 'supplier_type', 'guide',             'Guide',             'guide',             6),
      (p_tenant, 'supplier_type', 'cruise',            'Cruise',            'cruise',            7),
      (p_tenant, 'supplier_type', 'activity_provider', 'Activity Provider', 'activity_provider', 8),
      (p_tenant, 'supplier_type', 'attraction',        'Attraction',        'attraction',        9),
      (p_tenant, 'supplier_type', 'tour_operator',     'Tour Operator',     'tour_operator',     10),
      (p_tenant, 'supplier_type', 'ground_handler',    'Ground Handler',    'ground_handler',    11),
      (p_tenant, 'supplier_type', 'restaurant',        'Restaurant',        'restaurant',        12),
      (p_tenant, 'supplier_type', 'shop',              'Shop',              'shop',              13),
      (p_tenant, 'supplier_type', 'other',             'Other',             'other',             14)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'board_basis' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'board_basis', 'ro', 'Room Only',       1),
      (p_tenant, 'board_basis', 'bb', 'Bed & Breakfast', 2),
      (p_tenant, 'board_basis', 'hb', 'Half Board',      3),
      (p_tenant, 'board_basis', 'fb', 'Full Board',      4),
      (p_tenant, 'board_basis', 'ai', 'All Inclusive',   5)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'vehicle_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, meta, rank) VALUES
      (p_tenant, 'vehicle_type', 'sedan',          'Sedan',          '{"min_pax": 1, "max_pax": 2}',  1),
      (p_tenant, 'vehicle_type', 'suv',            'SUV',            '{"min_pax": 1, "max_pax": 4}',  2),
      (p_tenant, 'vehicle_type', '4x4',            '4x4',            '{"min_pax": 1, "max_pax": 6}',  3),
      (p_tenant, 'vehicle_type', 'minivan',        'Minivan',        '{"min_pax": 3, "max_pax": 8}',  4),
      (p_tenant, 'vehicle_type', 'van',            'Van',            '{"min_pax": 9, "max_pax": 14}', 5),
      (p_tenant, 'vehicle_type', 'minibus',        'Minibus',        '{"min_pax": 15, "max_pax": 24}', 6),
      (p_tenant, 'vehicle_type', 'bus',            'Bus',            '{"min_pax": 25, "max_pax": 45}', 7),
      (p_tenant, 'vehicle_type', 'horse_carriage', 'Horse Carriage', '{"min_pax": 1, "max_pax": 4}',  8)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'cruise_cabin' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'cruise_cabin', 'standard', 'Standard Cabin', 1),
      (p_tenant, 'cruise_cabin', 'deluxe',   'Deluxe Cabin',   2),
      (p_tenant, 'cruise_cabin', 'suite',    'Suite',          3)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'sleeper_cabin' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'sleeper_cabin', 'half_twin', 'Half Twin Cabin', 1),
      (p_tenant, 'sleeper_cabin', 'single',    'Single Cabin',    2)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  -- Day-train seat classes (new in 341). The five words the app hardcoded.
  IF p_kind IS NULL OR p_kind = 'train_class' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'train_class', 'first_class',     'First Class',     1),
      (p_tenant, 'train_class', 'second_class_ac', 'Second Class AC', 2),
      (p_tenant, 'train_class', 'second_class',    'Second Class',    3),
      (p_tenant, 'train_class', 'third_class',     'Third Class',     4),
      (p_tenant, 'train_class', 'business_class',  'Business Class',  5)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'meal_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'meal_type', 'breakfast',  'Breakfast',  1),
      (p_tenant, 'meal_type', 'brunch',     'Brunch',     2),
      (p_tenant, 'meal_type', 'lunch',      'Lunch',      3),
      (p_tenant, 'meal_type', 'dinner',     'Dinner',     4),
      (p_tenant, 'meal_type', 'snack',      'Snack',      5),
      (p_tenant, 'meal_type', 'half_board', 'Half Board', 6),
      (p_tenant, 'meal_type', 'full_board', 'Full Board', 7)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'hotel_property_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'hotel_property_type', 'hotel',      'Hotel',      1),
      (p_tenant, 'hotel_property_type', 'resort',     'Resort',     2),
      (p_tenant, 'hotel_property_type', 'apartment',  'Apartment',  3),
      (p_tenant, 'hotel_property_type', 'guesthouse', 'Guesthouse', 4),
      (p_tenant, 'hotel_property_type', 'cruise',     'Cruise',     5),
      (p_tenant, 'hotel_property_type', 'camp',       'Camp',       6)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'attraction_category' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'attraction_category', 'temple', 'Temple', 1),
      (p_tenant, 'attraction_category', 'pyramid', 'Pyramid', 2),
      (p_tenant, 'attraction_category', 'museum', 'Museum', 3),
      (p_tenant, 'attraction_category', 'tomb', 'Tomb', 4),
      (p_tenant, 'attraction_category', 'church', 'Church', 5),
      (p_tenant, 'attraction_category', 'mosque', 'Mosque', 6),
      (p_tenant, 'attraction_category', 'fortress', 'Fortress', 7),
      (p_tenant, 'attraction_category', 'palace', 'Palace', 8),
      (p_tenant, 'attraction_category', 'nature', 'Nature', 9),
      (p_tenant, 'attraction_category', 'entertainment', 'Entertainment', 10),
      (p_tenant, 'attraction_category', 'other', 'Other', 11)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'attraction_fee_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'attraction_fee_type', 'standard', 'Standard', 1),
      (p_tenant, 'attraction_fee_type', 'free', 'Free Entry', 2),
      (p_tenant, 'attraction_fee_type', 'donation', 'Donation Based', 3),
      (p_tenant, 'attraction_fee_type', 'included', 'Included in Package', 4)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'tipping_role' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'tipping_role', 'guide', 'Guide', 1),
      (p_tenant, 'tipping_role', 'driver', 'Driver', 2),
      (p_tenant, 'tipping_role', 'boat_crew', 'Boat Crew', 3),
      (p_tenant, 'tipping_role', 'porter', 'Porter', 4),
      (p_tenant, 'tipping_role', 'hotel_staff', 'Hotel Staff', 5),
      (p_tenant, 'tipping_role', 'restaurant', 'Restaurant', 6),
      (p_tenant, 'tipping_role', 'other', 'Other', 7)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'tipping_context' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'tipping_context', 'day_tour', 'Day Tour', 1),
      (p_tenant, 'tipping_context', 'half_day_tour', 'Half Day Tour', 2),
      (p_tenant, 'tipping_context', 'cruise', 'Cruise', 3),
      (p_tenant, 'tipping_context', 'transfer', 'Transfer', 4),
      (p_tenant, 'tipping_context', 'airport', 'Airport', 5),
      (p_tenant, 'tipping_context', 'hotel', 'Hotel', 6),
      (p_tenant, 'tipping_context', 'restaurant', 'Restaurant', 7),
      (p_tenant, 'tipping_context', 'felucca', 'Felucca', 8),
      (p_tenant, 'tipping_context', 'motorboat', 'Motorboat', 9)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'tipping_unit' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'tipping_unit', 'per_day', 'Per Day', 1),
      (p_tenant, 'tipping_unit', 'per_service', 'Per Service', 2),
      (p_tenant, 'tipping_unit', 'per_cruise', 'Per Cruise', 3),
      (p_tenant, 'tipping_unit', 'per_night', 'Per Night', 4),
      (p_tenant, 'tipping_unit', 'per_person', 'Per Person', 5)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'transport_service_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, meta, rank) VALUES
      (p_tenant, 'transport_service_type', 'airport_transfer', 'Airport Transfer', '{"needs_destination": false}', 1),
      (p_tenant, 'transport_service_type', 'city_transfer', 'City Transfer', '{"needs_destination": true}', 2),
      (p_tenant, 'transport_service_type', 'day_tour', 'Day Tour', '{"needs_destination": false}', 3),
      (p_tenant, 'transport_service_type', 'half_day', 'Half Day', '{"needs_destination": false}', 4),
      (p_tenant, 'transport_service_type', 'intercity_day_trip', 'Intercity Day Trip', '{"needs_destination": true}', 5),
      (p_tenant, 'transport_service_type', 'intercity_dropoff', 'Intercity Drop-off', '{"needs_destination": true}', 6),
      (p_tenant, 'transport_service_type', 'intercity_overnight', 'Intercity Overnight', '{"needs_destination": true}', 7),
      (p_tenant, 'transport_service_type', 'long_day_tour', 'Long Day Tour', '{"needs_destination": false}', 8),
      (p_tenant, 'transport_service_type', 'multi_day', 'Multi-Day', '{"needs_destination": false}', 9),
      (p_tenant, 'transport_service_type', 'outside_dinner', 'Outside Dinner Transfer', '{"needs_destination": false}', 10),
      (p_tenant, 'transport_service_type', 'sound_light', 'Sound & Light Transfer', '{"needs_destination": false}', 11)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'flight_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'flight_type', 'domestic', 'Domestic', 1),
      (p_tenant, 'flight_type', 'international', 'International', 2)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'flight_cabin' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'flight_cabin', 'economy', 'Economy', 1),
      (p_tenant, 'flight_cabin', 'business', 'Business', 2),
      (p_tenant, 'flight_cabin', 'first', 'First Class', 3)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'flight_frequency' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'flight_frequency', 'daily', 'Daily', 1),
      (p_tenant, 'flight_frequency', 'weekdays', 'Weekdays Only', 2),
      (p_tenant, 'flight_frequency', 'weekends', 'Weekends Only', 3),
      (p_tenant, 'flight_frequency', 'mon_wed_fri', 'Mon/Wed/Fri', 4),
      (p_tenant, 'flight_frequency', 'tue_thu_sat', 'Tue/Thu/Sat', 5),
      (p_tenant, 'flight_frequency', 'weekly', 'Weekly', 6),
      (p_tenant, 'flight_frequency', 'charter', 'Charter/On Demand', 7)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'airport_service_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'airport_service_type', 'meet_greet', 'Meet & Greet', 1),
      (p_tenant, 'airport_service_type', 'customs_assist', 'Customs Assist', 2),
      (p_tenant, 'airport_service_type', 'full_service', 'Full Service', 3),
      (p_tenant, 'airport_service_type', 'vip_service', 'VIP Service', 4)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'hotel_service_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'hotel_service_type', 'porter', 'Porter', 1),
      (p_tenant, 'hotel_service_type', 'checkin_assist', 'Check-in Assist', 2),
      (p_tenant, 'hotel_service_type', 'checkout_assist', 'Check-out Assist', 3),
      (p_tenant, 'hotel_service_type', 'full_service', 'Full Service', 4),
      (p_tenant, 'hotel_service_type', 'concierge', 'Concierge', 5)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'cuisine_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'cuisine_type', 'egyptian', 'Egyptian', 1),
      (p_tenant, 'cuisine_type', 'mediterranean', 'Mediterranean', 2),
      (p_tenant, 'cuisine_type', 'italian', 'Italian', 3),
      (p_tenant, 'cuisine_type', 'middle_eastern', 'Middle Eastern', 4),
      (p_tenant, 'cuisine_type', 'asian', 'Asian', 5),
      (p_tenant, 'cuisine_type', 'international', 'International', 6),
      (p_tenant, 'cuisine_type', 'seafood', 'Seafood', 7),
      (p_tenant, 'cuisine_type', 'lebanese', 'Lebanese', 8),
      (p_tenant, 'cuisine_type', 'turkish', 'Turkish', 9),
      (p_tenant, 'cuisine_type', 'indian', 'Indian', 10),
      (p_tenant, 'cuisine_type', 'korean', 'Korean', 11),
      (p_tenant, 'cuisine_type', 'chinese', 'Chinese', 12),
      (p_tenant, 'cuisine_type', 'japanese', 'Japanese', 13),
      (p_tenant, 'cuisine_type', 'french', 'French', 14)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'restaurant_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'restaurant_type', 'fine_dining', 'Fine Dining', 1),
      (p_tenant, 'restaurant_type', 'casual_dining', 'Casual Dining', 2),
      (p_tenant, 'restaurant_type', 'buffet', 'Buffet', 3),
      (p_tenant, 'restaurant_type', 'local_restaurant', 'Local Restaurant', 4),
      (p_tenant, 'restaurant_type', 'hotel_restaurant', 'Hotel Restaurant', 5),
      (p_tenant, 'restaurant_type', 'cruise_restaurant', 'Cruise Restaurant', 6),
      (p_tenant, 'restaurant_type', 'street_food', 'Street Food', 7),
      (p_tenant, 'restaurant_type', 'cafe', 'Café', 8)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'dietary_option' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'dietary_option', 'vegetarian', 'Vegetarian', 1),
      (p_tenant, 'dietary_option', 'vegan', 'Vegan', 2),
      (p_tenant, 'dietary_option', 'halal', 'Halal', 3),
      (p_tenant, 'dietary_option', 'gluten_free', 'Gluten-Free', 4),
      (p_tenant, 'dietary_option', 'dairy_free', 'Dairy-Free', 5),
      (p_tenant, 'dietary_option', 'nut_free', 'Nut-Free', 6),
      (p_tenant, 'dietary_option', 'kosher', 'Kosher', 7)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'activity_category' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'activity_category', 'ancient_sites', 'Ancient Sites', 1),
      (p_tenant, 'activity_category', 'museums', 'Museums', 2),
      (p_tenant, 'activity_category', 'desert_safari', 'Desert Safari', 3),
      (p_tenant, 'activity_category', 'water_activities', 'Water Activities', 4),
      (p_tenant, 'activity_category', 'cultural_experience', 'Cultural Experience', 5),
      (p_tenant, 'activity_category', 'adventure', 'Adventure', 6),
      (p_tenant, 'activity_category', 'religious_sites', 'Religious Sites', 7),
      (p_tenant, 'activity_category', 'nature_wildlife', 'Nature & Wildlife', 8),
      (p_tenant, 'activity_category', 'entertainment', 'Entertainment', 9),
      (p_tenant, 'activity_category', 'shopping_tours', 'Shopping Tours', 10),
      (p_tenant, 'activity_category', 'shows_events', 'Shows & Events', 11),
      (p_tenant, 'activity_category', 'nile_experience', 'Nile Experience', 12),
      (p_tenant, 'activity_category', 'local_transport', 'Local Transport', 13)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'activity_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'activity_type', 'guided_tour', 'Guided Tour', 1),
      (p_tenant, 'activity_type', 'self_guided', 'Self-Guided', 2),
      (p_tenant, 'activity_type', 'excursion', 'Excursion', 3),
      (p_tenant, 'activity_type', 'day_trip', 'Day Trip', 4),
      (p_tenant, 'activity_type', 'half_day_trip', 'Half-Day Trip', 5),
      (p_tenant, 'activity_type', 'experience', 'Experience', 6),
      (p_tenant, 'activity_type', 'workshop', 'Workshop', 7),
      (p_tenant, 'activity_type', 'show', 'Show', 8),
      (p_tenant, 'activity_type', 'cruise', 'Cruise', 9),
      (p_tenant, 'activity_type', 'ride', 'Ride', 10),
      (p_tenant, 'activity_type', 'activity', 'Activity', 11)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'activity_duration' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'activity_duration', '30_minutes', '30 minutes', 1),
      (p_tenant, 'activity_duration', '1_hour', '1 hour', 2),
      (p_tenant, 'activity_duration', '1_5_hours', '1.5 hours', 3),
      (p_tenant, 'activity_duration', '2_hours', '2 hours', 4),
      (p_tenant, 'activity_duration', '3_hours', '3 hours', 5),
      (p_tenant, 'activity_duration', '4_hours', '4 hours', 6),
      (p_tenant, 'activity_duration', 'half_day_4_5h', 'Half Day (4-5h)', 7),
      (p_tenant, 'activity_duration', 'full_day_6_8h', 'Full Day (6-8h)', 8),
      (p_tenant, 'activity_duration', 'extended_day_8_10h', 'Extended Day (8-10h)', 9),
      (p_tenant, 'activity_duration', 'multi_day', 'Multi-Day', 10)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'activity_unit' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'activity_unit', 'boat', 'boat', 1),
      (p_tenant, 'activity_unit', 'felucca', 'felucca', 2),
      (p_tenant, 'activity_unit', 'ride', 'ride', 3),
      (p_tenant, 'activity_unit', 'quad', 'quad', 4),
      (p_tenant, 'activity_unit', 'vehicle', 'vehicle', 5),
      (p_tenant, 'activity_unit', 'ticket', 'ticket', 6),
      (p_tenant, 'activity_unit', 'group', 'group', 7),
      (p_tenant, 'activity_unit', 'session', 'session', 8),
      (p_tenant, 'activity_unit', 'person', 'person', 9)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'guide_grade' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank, is_active) VALUES
      (p_tenant, 'guide_grade', 'egyptologist', 'Egyptologist', 1, true),
      (p_tenant, 'guide_grade', 'senior', 'Senior guide', 2, true),
      (p_tenant, 'guide_grade', 'licensed', 'Licensed Guide', 3, false),
      (p_tenant, 'guide_grade', 'local', 'Local Guide', 4, false),
      (p_tenant, 'guide_grade', 'specialist', 'Specialist', 5, false),
      (p_tenant, 'guide_grade', 'driver_guide', 'Driver Guide', 6, false),
      (p_tenant, 'guide_grade', 'birdwatching', 'Birdwatching Guide', 7, false),
      (p_tenant, 'guide_grade', 'bedouin', 'Bedouin Guide', 8, false)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'guide_duration' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'guide_duration', 'half_day', 'Half Day (4h)', 1),
      (p_tenant, 'guide_duration', 'full_day', 'Full Day (8h)', 2),
      (p_tenant, 'guide_duration', 'meet_greet', 'Meet & Assist day', 3),
      (p_tenant, 'guide_duration', 'extended', 'Extended (10h+)', 4),
      (p_tenant, 'guide_duration', 'hourly', 'Hourly', 5)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'guide_language' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'guide_language', 'english', 'English', 1),
      (p_tenant, 'guide_language', 'arabic', 'Arabic', 2),
      (p_tenant, 'guide_language', 'french', 'French', 3),
      (p_tenant, 'guide_language', 'german', 'German', 4),
      (p_tenant, 'guide_language', 'spanish', 'Spanish', 5),
      (p_tenant, 'guide_language', 'italian', 'Italian', 6),
      (p_tenant, 'guide_language', 'russian', 'Russian', 7),
      (p_tenant, 'guide_language', 'chinese', 'Chinese', 8),
      (p_tenant, 'guide_language', 'japanese', 'Japanese', 9),
      (p_tenant, 'guide_language', 'portuguese', 'Portuguese', 10),
      (p_tenant, 'guide_language', 'dutch', 'Dutch', 11),
      (p_tenant, 'guide_language', 'polish', 'Polish', 12)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'rate_season' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'rate_season', 'all_year', 'All Year', 1),
      (p_tenant, 'rate_season', 'low_season', 'Low Season', 2),
      (p_tenant, 'rate_season', 'high_season', 'High Season', 3),
      (p_tenant, 'rate_season', 'peak_season', 'Peak Season', 4),
      (p_tenant, 'rate_season', 'summer', 'Summer', 5),
      (p_tenant, 'rate_season', 'winter', 'Winter', 6)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  -- Airlines carry their IATA code in meta (fills the flight service code).
  IF p_kind IS NULL OR p_kind = 'airline' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, meta, rank) VALUES
      (p_tenant, 'airline', 'egyptair', 'EgyptAir', '{"code": "MS"}', 1),
      (p_tenant, 'airline', 'nile_air', 'Nile Air', '{"code": "NP"}', 2),
      (p_tenant, 'airline', 'air_cairo', 'Air Cairo', '{"code": "SM"}', 3),
      (p_tenant, 'airline', 'flydubai', 'FlyDubai', '{"code": "FZ"}', 4),
      (p_tenant, 'airline', 'emirates', 'Emirates', '{"code": "EK"}', 5),
      (p_tenant, 'airline', 'qatar_airways', 'Qatar Airways', '{"code": "QR"}', 6),
      (p_tenant, 'airline', 'turkish_airlines', 'Turkish Airlines', '{"code": "TK"}', 7),
      (p_tenant, 'airline', 'lufthansa', 'Lufthansa', '{"code": "LH"}', 8),
      (p_tenant, 'airline', 'british_airways', 'British Airways', '{"code": "BA"}', 9),
      (p_tenant, 'airline', 'air_france', 'Air France', '{"code": "AF"}', 10),
      (p_tenant, 'airline', 'klm', 'KLM', '{"code": "KL"}', 11),
      (p_tenant, 'airline', 'etihad', 'Etihad', '{"code": "EY"}', 12),
      (p_tenant, 'airline', 'saudia', 'Saudia', '{"code": "SV"}', 13),
      (p_tenant, 'airline', 'royal_jordanian', 'Royal Jordanian', '{"code": "RJ"}', 14),
      (p_tenant, 'airline', 'middle_east_airlines', 'Middle East Airlines', '{"code": "ME"}', 15),
      (p_tenant, 'airline', 'air_arabia', 'Air Arabia', '{"code": "G9"}', 16),
      (p_tenant, 'airline', 'other', 'Other', '{}', 17)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  -- Hotel supplements; the description is the group the form shows them under.
  IF p_kind IS NULL OR p_kind = 'hotel_supplement' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, description, rank) VALUES
      (p_tenant, 'hotel_supplement', 'view_nile', 'Nile View', 'View', 1),
      (p_tenant, 'hotel_supplement', 'view_sea', 'Sea View', 'View', 2),
      (p_tenant, 'hotel_supplement', 'view_pyramid', 'Pyramid View', 'View', 3),
      (p_tenant, 'hotel_supplement', 'view_garden', 'Garden View', 'View', 4),
      (p_tenant, 'hotel_supplement', 'view_pool', 'Pool View', 'View', 5),
      (p_tenant, 'hotel_supplement', 'upper_floor', 'Upper Floor', 'Room', 6),
      (p_tenant, 'hotel_supplement', 'half_board', 'Half Board (HB)', 'Meal Plan', 7),
      (p_tenant, 'hotel_supplement', 'full_board', 'Full Board (FB)', 'Meal Plan', 8),
      (p_tenant, 'hotel_supplement', 'all_inclusive', 'All Inclusive (AI)', 'Meal Plan', 9),
      (p_tenant, 'hotel_supplement', 'ultra_all_inclusive', 'Ultra All Inclusive (UAI)', 'Meal Plan', 10)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  -- Airport directions. The engine selects by KEY (arrival/departure, or both).
  IF p_kind IS NULL OR p_kind = 'airport_direction' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'airport_direction', 'arrival',   'Arrival',         1),
      (p_tenant, 'airport_direction', 'departure', 'Departure',       2),
      (p_tenant, 'airport_direction', 'both',      'Both directions', 3)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  -- Activity pricing types. The engine prices by KEY; the description is the
  -- explanation the form shows under each choice.
  IF p_kind IS NULL OR p_kind = 'activity_pricing_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, description, rank) VALUES
      (p_tenant, 'activity_pricing_type', 'per_person', 'Per Person', 'Rate multiplied by number of travelers',  1),
      (p_tenant, 'activity_pricing_type', 'per_unit',   'Per Unit',   'Flat rate per boat/vehicle/ride',         2),
      (p_tenant, 'activity_pricing_type', 'flat',       'Flat Rate',  'Single price regardless of group size',   3),
      (p_tenant, 'activity_pricing_type', 'tiered',     'Tiered',     'Per-person rate drops as the group grows', 4)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'tour_type' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, description, rank) VALUES
      (p_tenant, 'tour_type', 'day_tour',  'Day Tour',       'One day, measured in hours',        1),
      (p_tenant, 'tour_type', 'multi_day', 'Multi-Day Tour', 'Several days, with nights',         2),
      (p_tenant, 'tour_type', 'stopover',  'Stopover Tour',  'A layover trip, measured in hours', 3)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'tour_physical_level' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, description, rank) VALUES
      (p_tenant, 'tour_physical_level', 'easy',        'Easy',        'Suitable for all',      1),
      (p_tenant, 'tour_physical_level', 'moderate',    'Moderate',    'Some walking',          2),
      (p_tenant, 'tour_physical_level', 'challenging', 'Challenging', 'Active travellers',     3),
      (p_tenant, 'tour_physical_level', 'demanding',   'Demanding',   'Fit travellers only',   4)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'tour_best_for' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, description, rank) VALUES
      (p_tenant, 'tour_best_for', 'families',            'Families',            NULL,  1),
      (p_tenant, 'tour_best_for', 'couples',             'Couples',             NULL,  2),
      (p_tenant, 'tour_best_for', 'solo_travelers',      'Solo Travelers',      NULL,  3),
      (p_tenant, 'tour_best_for', 'groups',              'Groups',              NULL,  4),
      (p_tenant, 'tour_best_for', 'seniors',             'Seniors',             NULL,  5),
      (p_tenant, 'tour_best_for', 'history_buffs',       'History Buffs',       NULL,  6),
      (p_tenant, 'tour_best_for', 'adventure_seekers',   'Adventure Seekers',   NULL,  7),
      (p_tenant, 'tour_best_for', 'photography',         'Photography',         NULL,  8),
      (p_tenant, 'tour_best_for', 'relaxation',          'Relaxation',          NULL,  9),
      (p_tenant, 'tour_best_for', 'first_time_visitors', 'First-time Visitors', NULL, 10),
      (p_tenant, 'tour_best_for', 'repeat_visitors',     'Repeat Visitors',     NULL, 11),
      (p_tenant, 'tour_best_for', 'luxury_travelers',    'Luxury Travelers',    NULL, 12),
      (p_tenant, 'tour_best_for', 'budget_travelers',    'Budget Travelers',    NULL, 13)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'tour_theme' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, description, rank) VALUES
      (p_tenant, 'tour_theme', 'cultural',   'Cultural',            'History, museums and monuments', 1),
      (p_tenant, 'tour_theme', 'adventure',  'Adventure',           'Desert, diving, active travel',  2),
      (p_tenant, 'tour_theme', 'relaxation', 'Beach & Relaxation',  'Resorts and slow days',          3),
      (p_tenant, 'tour_theme', 'religious',  'Religious',           'Pilgrimage and holy sites',      4),
      (p_tenant, 'tour_theme', 'cruise',     'Cruise',              'Nile and lake sailings',         5),
      (p_tenant, 'tour_theme', 'honeymoon',  'Honeymoon',           'Couples and special occasions',  6)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  IF p_kind IS NULL OR p_kind = 'guide_mode' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, description, rank) VALUES
      (p_tenant, 'guide_mode', 'spot',       'Spot guide',       'A local guide on each sightseeing day, in that city',                      1),
      (p_tenant, 'guide_mode', 'throughout', 'Throughout guide', 'One guide travels with the group the whole trip (fee every day, a bed each night, one vehicle seat)', 2)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  -- Why an enquiry did not become a booking (new in 507).
  IF p_kind IS NULL OR p_kind = 'lost_reason' THEN
    INSERT INTO tenant_vocabularies (tenant_id, kind, key, label, rank) VALUES
      (p_tenant, 'lost_reason', 'too_expensive',     'Too expensive',              1),
      (p_tenant, 'lost_reason', 'no_reply',          'No reply from the customer', 2),
      (p_tenant, 'lost_reason', 'booked_elsewhere',  'Booked elsewhere',           3),
      (p_tenant, 'lost_reason', 'dates_unavailable', 'Dates not available',        4),
      (p_tenant, 'lost_reason', 'not_travelling',    'Not travelling now',         5),
      (p_tenant, 'lost_reason', 'not_offered',       'We don''t offer it',         6),
      (p_tenant, 'lost_reason', 'other',             'Other',                      7)
    ON CONFLICT ON CONSTRAINT tenant_vocabularies_unique_key DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END IF;

  RETURN inserted;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.seed_tenant_vocabulary(uuid, text) FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT id FROM tenants LOOP
    PERFORM seed_tenant_vocabulary(r.id, 'lost_reason');
  END LOOP;
END $$;

-- ------------------------------------------------------------------ 3. tables

CREATE TABLE IF NOT EXISTS public.sales_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL DEFAULT 'direct' CHECK (source IN ('website', 'email', 'whatsapp', 'concierge', 'direct')),
  publish_enquiry_id UUID REFERENCES public.publish_enquiries(id) ON DELETE SET NULL,
  concierge_brief_id UUID REFERENCES public.concierge_briefs(id) ON DELETE SET NULL,
  itinerary_id UUID REFERENCES public.itineraries(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  manual_quote_amount NUMERIC(12,2) CHECK (manual_quote_amount > 0),
  manual_quote_currency TEXT CHECK (manual_quote_currency ~ '^[A-Z]{3}$'),
  manual_quoted_at TIMESTAMPTZ,
  first_reply_at TIMESTAMPTZ,
  closed_as TEXT CHECK (closed_as IN ('lost', 'not_enquiry')),
  closed_at TIMESTAMPTZ,
  closed_by UUID,
  lost_reason TEXT CHECK (lost_reason ~ '^[a-z0-9_]{1,50}$'),
  lost_note TEXT CHECK (length(lost_note) <= 500),
  updated_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT sales_cases_closing CHECK (
    (closed_as IS NULL) = (closed_at IS NULL)
    AND (closed_as IS NOT DISTINCT FROM 'lost') = (lost_reason IS NOT NULL)),
  CONSTRAINT sales_cases_manual_quote CHECK (
    (manual_quoted_at IS NULL) = (manual_quote_amount IS NULL)
    AND (manual_quoted_at IS NULL) = (manual_quote_currency IS NULL))
);
COMMENT ON TABLE public.sales_cases IS 'One trip request. Its board column is worked out, never stored (lib/sales/stage.ts).';
COMMENT ON COLUMN public.sales_cases.updated_by IS 'The login behind the last staff change; NULL when the case changed by itself.';

CREATE INDEX IF NOT EXISTS sales_cases_board ON public.sales_cases (tenant_id, opened_at DESC);
CREATE INDEX IF NOT EXISTS sales_cases_client ON public.sales_cases (client_id, opened_at DESC);
CREATE INDEX IF NOT EXISTS sales_cases_itinerary ON public.sales_cases (itinerary_id) WHERE itinerary_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS sales_cases_one_per_booking ON public.sales_cases (booking_id) WHERE booking_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.sales_case_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES public.sales_cases(id) ON DELETE CASCADE,
  event TEXT NOT NULL CHECK (event IN ('lost', 'not_enquiry', 'reopened', 'assigned', 'quoted_by_message')),
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  actor UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sales_case_history_case ON public.sales_case_history (case_id, created_at);

-- Read by the company; written only by the app's routes and these functions.
ALTER TABLE public.sales_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_case_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sales_cases_read ON public.sales_cases;
CREATE POLICY sales_cases_read ON public.sales_cases FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS sales_case_history_read ON public.sales_case_history;
CREATE POLICY sales_case_history_read ON public.sales_case_history FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());
REVOKE ALL ON public.sales_cases, public.sales_case_history FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.sales_cases, public.sales_case_history FROM authenticated;
GRANT SELECT ON public.sales_cases, public.sales_case_history TO authenticated;
GRANT ALL ON public.sales_cases, public.sales_case_history TO service_role;

DROP TRIGGER IF EXISTS trg_sales_cases_assignee_tenant ON public.sales_cases;
CREATE TRIGGER trg_sales_cases_assignee_tenant
  BEFORE INSERT OR UPDATE OF assigned_to ON public.sales_cases
  FOR EACH ROW EXECUTE FUNCTION public.assert_assignee_in_tenant();

/* Closing, reopening, reassigning and quoting by message are kept. */
CREATE OR REPLACE FUNCTION public.sales_cases_record()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.closed_as IS NOT NULL AND NEW.closed_as IS DISTINCT FROM OLD.closed_as THEN
    INSERT INTO sales_case_history (tenant_id, case_id, event, detail, actor) VALUES (NEW.tenant_id, NEW.id, 'reopened',
      jsonb_strip_nulls(jsonb_build_object('was', OLD.closed_as, 'reason', OLD.lost_reason, 'note', OLD.lost_note)), NEW.updated_by);
  END IF;
  IF NEW.closed_as IS NOT NULL AND NEW.closed_as IS DISTINCT FROM OLD.closed_as THEN
    INSERT INTO sales_case_history (tenant_id, case_id, event, detail, actor) VALUES (NEW.tenant_id, NEW.id, NEW.closed_as,
      jsonb_strip_nulls(jsonb_build_object('reason', NEW.lost_reason, 'note', NEW.lost_note)), NEW.closed_by);
  END IF;
  IF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
    INSERT INTO sales_case_history (tenant_id, case_id, event, detail, actor) VALUES (NEW.tenant_id, NEW.id, 'assigned',
      jsonb_build_object('from', OLD.assigned_to, 'to', NEW.assigned_to), NEW.updated_by);
  END IF;
  IF NEW.manual_quoted_at IS NOT NULL AND NEW.manual_quoted_at IS DISTINCT FROM OLD.manual_quoted_at THEN
    INSERT INTO sales_case_history (tenant_id, case_id, event, detail, actor) VALUES (NEW.tenant_id, NEW.id, 'quoted_by_message',
      jsonb_build_object('amount', NEW.manual_quote_amount, 'currency', NEW.manual_quote_currency), NEW.updated_by);
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_sales_cases_record ON public.sales_cases;
CREATE TRIGGER trg_sales_cases_record AFTER UPDATE ON public.sales_cases
  FOR EACH ROW EXECUTE FUNCTION public.sales_cases_record();

-- ----------------------------------------------------- 4. opening and joining

CREATE OR REPLACE FUNCTION public.sales_source(p_source text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN p_source IN ('website', 'email', 'whatsapp', 'concierge') THEN p_source ELSE 'direct' END
$$;

/* When this person asked: their form, their brief, else the first message of
   the fortnight before they were filed (email leads are filed at the next
   sync, minutes or hours later), else when they were filed. */
CREATE OR REPLACE FUNCTION public.sales_asked_at(p_client_id uuid, p_filed_at timestamptz)
RETURNS timestamptz LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce(
    (SELECT min(e.created_at) FROM publish_enquiries e WHERE e.client_id = c.id AND c.client_source = 'website'),
    (SELECT min(b.received_at) FROM concierge_briefs b WHERE b.client_id = c.id AND c.client_source = 'concierge'),
    (SELECT min(m.message_at) FROM unified_conversations u
       JOIN unified_messages m ON m.unified_conversation_id = u.id
      WHERE u.client_id = c.id AND m.direction = 'inbound' AND m.channel IN ('email', 'whatsapp')
        AND m.message_at BETWEEN p_filed_at - interval '14 days' AND p_filed_at + interval '1 hour'),
    p_filed_at)
    FROM clients c WHERE c.id = p_client_id
$$;

/* Our first email or WhatsApp after p_from that did not fail. */
CREATE OR REPLACE FUNCTION public.sales_first_reply(p_client_id uuid, p_from timestamptz)
RETURNS timestamptz LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT min(m.message_at) FROM unified_conversations u
    JOIN unified_messages m ON m.unified_conversation_id = u.id
   WHERE u.client_id = p_client_id AND m.direction = 'outbound' AND m.channel IN ('email', 'whatsapp')
     AND m.status IS DISTINCT FROM 'failed' AND m.message_at > p_from
$$;

/* The client's newest case learns when it was first answered. */
CREATE OR REPLACE FUNCTION public.sales_refresh_first_reply(p_client_id uuid)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  UPDATE sales_cases s SET first_reply_at = f.at, updated_by = NULL, updated_at = now()
    FROM (SELECT c.id, sales_first_reply(c.client_id, c.opened_at) AS at
            FROM sales_cases c WHERE c.client_id = p_client_id ORDER BY c.opened_at DESC LIMIT 1) f
   WHERE s.id = f.id AND s.first_reply_at IS DISTINCT FROM f.at
$$;

/* The one way a case is opened or found.
     p_kind 'lead'     a person was filed: opens their first case, nothing else
            'message'  they wrote: opens their first case, or reopens a lost one
            'request'  a form, a brief or New request: their request without a
                       booking (reopened), else a new one
   NULL when the person has no place on the board (blocked, other company). */
CREATE OR REPLACE FUNCTION public.open_sales_case(
  p_tenant_id uuid, p_client_id uuid, p_kind text, p_source text, p_at timestamptz, p_by uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_case sales_cases;
BEGIN
  IF p_kind NOT IN ('lead', 'message', 'request') THEN
    RAISE EXCEPTION 'unknown kind of sales case: %', p_kind;
  END IF;
  -- Two messages at once must not open two cases.
  PERFORM pg_advisory_xact_lock(hashtextextended('sales_case:' || p_client_id::text, 0));
  IF NOT EXISTS (
    SELECT 1 FROM clients c
     WHERE c.id = p_client_id AND c.tenant_id = p_tenant_id AND c.status IS DISTINCT FROM 'blocked'
       AND NOT EXISTS (SELECT 1 FROM whatsapp_blocked_numbers w
                        WHERE w.tenant_id = c.tenant_id
                          AND contact_digits(w.phone_number) IN (contact_digits(c.phone), contact_digits(c.whatsapp)))
  ) THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_case FROM sales_cases s
   WHERE s.client_id = p_client_id AND (p_kind <> 'request' OR s.booking_id IS NULL)
   ORDER BY s.opened_at DESC LIMIT 1;

  IF v_case.id IS NULL THEN
    INSERT INTO sales_cases (tenant_id, client_id, opened_at, source, updated_by)
    VALUES (p_tenant_id, p_client_id, coalesce(p_at, now()), sales_source(p_source), p_by)
    RETURNING * INTO v_case;
    UPDATE sales_cases SET first_reply_at = sales_first_reply(p_client_id, v_case.opened_at) WHERE id = v_case.id;
  ELSIF v_case.closed_as IS NOT NULL
        AND (p_kind = 'request' OR (p_kind = 'message' AND v_case.closed_as = 'lost' AND p_at > v_case.closed_at)) THEN
    UPDATE sales_cases SET closed_as = NULL, closed_at = NULL, closed_by = NULL, lost_reason = NULL, lost_note = NULL,
           updated_by = p_by, updated_at = now()
     WHERE id = v_case.id;
  END IF;
  RETURN v_case.id;
END;
$$;

/* A quote, itinerary or booking joins the request it answers. */
CREATE OR REPLACE FUNCTION public.sales_attach_trip(
  p_tenant_id uuid, p_client_id uuid, p_itinerary_id uuid, p_booking_id uuid, p_assigned_to uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('sales_case:' || p_client_id::text, 0));
  -- The booking's own case, even when the booking moved to another client.
  SELECT s.id INTO v_id FROM sales_cases s WHERE s.booking_id = p_booking_id;
  IF v_id IS NOT NULL THEN
    UPDATE sales_cases SET client_id = p_client_id, itinerary_id = coalesce(p_itinerary_id, itinerary_id), updated_by = NULL, updated_at = now()
     WHERE id = v_id AND (client_id <> p_client_id OR itinerary_id IS DISTINCT FROM coalesce(p_itinerary_id, itinerary_id));
    RETURN v_id;
  END IF;
  -- The case of this very trip. A trip booked again takes the place of its
  -- cancelled booking; a second live booking of it is another case.
  SELECT s.id INTO v_id FROM sales_cases s
    LEFT JOIN bookings b ON b.id = s.booking_id
   WHERE s.itinerary_id = p_itinerary_id AND s.client_id = p_client_id
     AND (p_booking_id IS NULL OR s.booking_id IS NULL OR b.status = 'cancelled')
   ORDER BY s.opened_at DESC LIMIT 1;
  IF v_id IS NULL THEN
    v_id := open_sales_case(p_tenant_id, p_client_id, 'request',
      (SELECT c.client_source FROM clients c WHERE c.id = p_client_id
        AND NOT EXISTS (SELECT 1 FROM sales_cases s WHERE s.client_id = c.id)), now());
  END IF;
  UPDATE sales_cases
     SET itinerary_id = coalesce(p_itinerary_id, itinerary_id), booking_id = coalesce(p_booking_id, booking_id),
         assigned_to = coalesce(assigned_to, p_assigned_to),
         closed_as = NULL, closed_at = NULL, closed_by = NULL, lost_reason = NULL, lost_note = NULL,
         updated_by = NULL, updated_at = now()
   WHERE id = v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.sales_on_client()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IN ('lead', 'prospect') THEN
    PERFORM open_sales_case(NEW.tenant_id, NEW.id, 'lead', NEW.client_source, sales_asked_at(NEW.id, now()));
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'sales case for client %: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.sales_on_conversation()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_linked boolean := TG_OP = 'INSERT' OR NEW.client_id IS DISTINCT FROM OLD.client_id;
  v_new boolean;
  v_source text;
BEGIN
  IF NEW.client_id IS NULL THEN
    RETURN NULL;
  END IF;
  -- Old mail arriving with a first sync is not somebody writing today.
  IF NEW.last_inbound_at > now() - interval '14 days'
     AND (v_linked OR OLD.last_inbound_at IS NULL OR NEW.last_inbound_at > OLD.last_inbound_at) THEN
    -- Someone filed this moment keeps the source they were filed with.
    SELECT c.created_at > now() - interval '1 hour', c.client_source INTO v_new, v_source FROM clients c WHERE c.id = NEW.client_id;
    PERFORM open_sales_case(NEW.tenant_id, NEW.client_id, 'message',
      CASE WHEN v_new AND sales_source(v_source) <> 'direct' THEN v_source ELSE NEW.last_message_channel END,
      CASE WHEN EXISTS (SELECT 1 FROM sales_cases s WHERE s.client_id = NEW.client_id) THEN NEW.last_inbound_at
           WHEN v_new THEN sales_asked_at(NEW.client_id, now())
           ELSE coalesce(NEW.awaiting_reply_since, NEW.last_inbound_at) END);
  END IF;
  IF NEW.last_outbound_at IS NOT NULL AND (v_linked OR NEW.last_outbound_at IS DISTINCT FROM OLD.last_outbound_at) THEN
    PERFORM sales_refresh_first_reply(NEW.client_id);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'sales case for conversation %: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

/* WhatsApp reports a message that failed after it was sent: not a reply. */
CREATE OR REPLACE FUNCTION public.sales_on_failed_message()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_client uuid;
BEGIN
  FOR v_client IN SELECT u.client_id FROM unified_conversations u
                   WHERE u.whatsapp_conversation_id = NEW.conversation_id AND u.client_id IS NOT NULL LOOP
    PERFORM sales_refresh_first_reply(v_client);
  END LOOP;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'sales case for failed message %: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.sales_on_enquiry()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
BEGIN
  IF NEW.client_id IS NULL OR (TG_OP = 'UPDATE' AND NEW.client_id IS NOT DISTINCT FROM OLD.client_id) THEN
    RETURN NULL;
  END IF;
  v_id := open_sales_case(NEW.tenant_id, NEW.client_id, 'request', 'website', NEW.created_at);
  UPDATE sales_cases SET publish_enquiry_id = NEW.id, updated_by = NULL, updated_at = now() WHERE id = v_id;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'sales case for enquiry %: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.sales_on_brief()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
BEGIN
  IF NEW.client_id IS NULL OR NEW.tenant_id IS NULL OR (TG_OP = 'UPDATE' AND NEW.client_id IS NOT DISTINCT FROM OLD.client_id) THEN
    RETURN NULL;
  END IF;
  v_id := open_sales_case(NEW.tenant_id, NEW.client_id, 'request', 'concierge', NEW.received_at);
  UPDATE sales_cases SET concierge_brief_id = NEW.id, updated_by = NULL, updated_at = now() WHERE id = v_id;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'sales case for brief %: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.sales_on_itinerary()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.client_id IS NULL OR NEW.partner_id IS NOT NULL
     OR (TG_OP = 'UPDATE' AND NEW.client_id IS NOT DISTINCT FROM OLD.client_id) THEN
    RETURN NULL;
  END IF;
  PERFORM sales_attach_trip(NEW.tenant_id, NEW.client_id, NEW.id, NULL, NEW.assigned_to);
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'sales case for itinerary %: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.sales_on_quote()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_client uuid := NEW.client_id;
  v_itinerary_client uuid;
  v_partner uuid;
BEGIN
  -- A new quote, one moved to another client or trip, one sent or accepted.
  IF TG_OP = 'UPDATE'
     AND NEW.client_id IS NOT DISTINCT FROM OLD.client_id
     AND NEW.itinerary_id IS NOT DISTINCT FROM OLD.itinerary_id
     AND (NEW.status IS NOT DISTINCT FROM OLD.status OR NEW.status NOT IN ('sent', 'accepted')) THEN
    RETURN NULL;
  END IF;
  -- Already booked: its booking has the case, whatever the quote does next.
  IF EXISTS (SELECT 1 FROM bookings b WHERE b.quote_id = NEW.id AND b.status <> 'cancelled') THEN
    RETURN NULL;
  END IF;
  SELECT i.client_id, i.partner_id INTO v_itinerary_client, v_partner FROM itineraries i WHERE i.id = NEW.itinerary_id;
  v_client := coalesce(v_client, v_itinerary_client);
  IF v_client IS NOT NULL AND v_partner IS NULL THEN
    PERFORM sales_attach_trip(NEW.tenant_id, v_client, NEW.itinerary_id, NULL, NULL);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'sales case for quote %: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

/* The person a booking is for; NULL for a partner's. */
CREATE OR REPLACE FUNCTION public.sales_booking_client(b public.bookings)
RETURNS uuid LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE WHEN b.partner_id IS NULL AND b.quote_type IS DISTINCT FROM 'b2b' THEN coalesce(
    b.client_id,
    (SELECT i.client_id FROM itineraries i WHERE i.id = b.itinerary_id AND i.partner_id IS NULL),
    (SELECT q.client_id FROM b2c_quotes q WHERE q.id = b.quote_id)) END
$$;

CREATE OR REPLACE FUNCTION public.sales_on_booking()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_client uuid := sales_booking_client(NEW);
BEGIN
  -- A form that saves every field again has not moved the booking: an old
  -- finished trip must not land on the same person's new request.
  IF TG_OP = 'UPDATE' AND NEW.client_id IS NOT DISTINCT FROM OLD.client_id
     AND NEW.itinerary_id IS NOT DISTINCT FROM OLD.itinerary_id THEN
    RETURN NULL;
  END IF;
  IF v_client IS NOT NULL THEN
    PERFORM sales_attach_trip(NEW.tenant_id, v_client, NEW.itinerary_id, NEW.id, NEW.assigned_to);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'sales case for booking %: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

-- After trg_link_client_to_conversations (506, by name), so a lead's messages
-- are already theirs when their case opens.
DROP TRIGGER IF EXISTS trg_sales_case_client ON public.clients;
CREATE TRIGGER trg_sales_case_client AFTER INSERT ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.sales_on_client();
DROP TRIGGER IF EXISTS trg_sales_case_conversation ON public.unified_conversations;
CREATE TRIGGER trg_sales_case_conversation
  AFTER INSERT OR UPDATE OF client_id, last_inbound_at, last_outbound_at ON public.unified_conversations
  FOR EACH ROW EXECUTE FUNCTION public.sales_on_conversation();
DROP TRIGGER IF EXISTS trg_sales_case_failed_message ON public.whatsapp_messages;
CREATE TRIGGER trg_sales_case_failed_message AFTER UPDATE OF status ON public.whatsapp_messages
  FOR EACH ROW WHEN (NEW.direction = 'outbound' AND NEW.status = 'failed' AND OLD.status IS DISTINCT FROM 'failed')
  EXECUTE FUNCTION public.sales_on_failed_message();
DROP TRIGGER IF EXISTS trg_sales_case_enquiry ON public.publish_enquiries;
CREATE TRIGGER trg_sales_case_enquiry AFTER INSERT OR UPDATE OF client_id ON public.publish_enquiries
  FOR EACH ROW EXECUTE FUNCTION public.sales_on_enquiry();
DROP TRIGGER IF EXISTS trg_sales_case_brief ON public.concierge_briefs;
CREATE TRIGGER trg_sales_case_brief AFTER INSERT OR UPDATE OF client_id ON public.concierge_briefs
  FOR EACH ROW EXECUTE FUNCTION public.sales_on_brief();
DROP TRIGGER IF EXISTS trg_sales_case_itinerary ON public.itineraries;
CREATE TRIGGER trg_sales_case_itinerary AFTER INSERT OR UPDATE OF client_id ON public.itineraries
  FOR EACH ROW EXECUTE FUNCTION public.sales_on_itinerary();
DROP TRIGGER IF EXISTS trg_sales_case_quote ON public.b2c_quotes;
CREATE TRIGGER trg_sales_case_quote AFTER INSERT OR UPDATE OF client_id, itinerary_id, status ON public.b2c_quotes
  FOR EACH ROW EXECUTE FUNCTION public.sales_on_quote();
DROP TRIGGER IF EXISTS trg_sales_case_booking ON public.bookings;
CREATE TRIGGER trg_sales_case_booking AFTER INSERT OR UPDATE OF client_id, itinerary_id ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.sales_on_booking();

/* Opens the cases that should exist and do not: leads of the last p_days, and
   everyone with a live quote or booking. Run once below, then every night
   (/api/cron/sales-cases-check), where anything but 0 means a trigger failed.
   Returns how many leads, quotes and bookings had no case. */
CREATE OR REPLACE FUNCTION public.fill_sales_cases(p_days integer DEFAULT 60)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r RECORD;
  v_id uuid;
  v_filled integer := 0;
BEGIN
  FOR r IN
    SELECT c.id, c.tenant_id, c.client_source, c.created_at FROM clients c
     WHERE NOT EXISTS (SELECT 1 FROM sales_cases s WHERE s.client_id = c.id)
       AND (   (c.status IN ('lead', 'prospect') AND c.created_at > now() - make_interval(days => p_days))
            OR EXISTS (SELECT 1 FROM b2c_quotes q LEFT JOIN itineraries i ON i.id = q.itinerary_id
                        WHERE coalesce(q.client_id, i.client_id) = c.id AND i.partner_id IS NULL
                          AND q.status IN ('draft', 'sent', 'viewed', 'accepted')
                          AND (q.valid_until IS NULL OR q.valid_until >= current_date))
            OR EXISTS (SELECT 1 FROM bookings b
                        WHERE sales_booking_client(b) = c.id AND b.status NOT IN ('cancelled', 'completed')))
     ORDER BY c.created_at
  LOOP
    v_id := open_sales_case(r.tenant_id, r.id, 'lead', r.client_source, sales_asked_at(r.id, r.created_at));
    CONTINUE WHEN v_id IS NULL;
    UPDATE sales_cases s SET
      publish_enquiry_id = (SELECT e.id FROM publish_enquiries e WHERE e.client_id = r.id ORDER BY e.created_at DESC LIMIT 1),
      concierge_brief_id = (SELECT b.id FROM concierge_briefs b WHERE b.client_id = r.id ORDER BY b.received_at DESC LIMIT 1),
      itinerary_id = (SELECT i.id FROM itineraries i WHERE i.client_id = r.id AND i.partner_id IS NULL ORDER BY i.created_at DESC LIMIT 1)
     WHERE s.id = v_id;
    v_filled := v_filled + 1;
  END LOOP;

  FOR r IN
    SELECT b.id, b.tenant_id, b.itinerary_id, b.assigned_to, sales_booking_client(b) AS client_id FROM bookings b
     WHERE b.status NOT IN ('cancelled', 'completed') AND sales_booking_client(b) IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM sales_cases s WHERE s.booking_id = b.id)
     ORDER BY b.created_at
  LOOP
    IF sales_attach_trip(r.tenant_id, r.client_id, r.itinerary_id, r.id, r.assigned_to) IS NOT NULL THEN
      v_filled := v_filled + 1;
    END IF;
  END LOOP;
  RETURN v_filled;
END;
$$;

-- ----------------------------------------------------------------- 5. reading

/* One row per case, with the records its column is worked out from.
     'open'       not closed, and the trip is not over
     'completed'  the trip is over
     'closed'     lost, not an enquiry, or the booking was cancelled
   A quote belongs to the case of its trip, else to the request that was open
   when it was made. Links without the price are for a partner's customers and
   say nothing about this one. SECURITY INVOKER: the caller's RLS applies. */
CREATE OR REPLACE FUNCTION public.sales_board_cards(
  p_tenant_id uuid, p_scope text, p_today date, p_from timestamptz DEFAULT NULL, p_case_id uuid DEFAULT NULL)
RETURNS TABLE (
  id uuid, client_id uuid, client_name text, opened_at timestamptz, source text, assigned_to uuid,
  first_reply_at timestamptz, manual_quote_amount numeric, manual_quote_currency text, manual_quoted_at timestamptz,
  closed_as text, closed_at timestamptz, lost_reason text, lost_note text,
  conversation_id uuid, last_inbound_at timestamptz, awaiting_reply_since timestamptz,
  booking jsonb, itinerary jsonb, quotes jsonb, enquiry jsonb, brief jsonb)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT s.id, s.client_id, coalesce(nullif(trim(c.full_name), ''), c.email, c.phone, c.whatsapp)::text, s.opened_at, s.source, s.assigned_to,
         s.first_reply_at, s.manual_quote_amount, s.manual_quote_currency, s.manual_quoted_at,
         s.closed_as, s.closed_at, s.lost_reason, s.lost_note,
         talk.id, talk.last_inbound_at, talk.awaiting_reply_since,
         CASE WHEN b.id IS NOT NULL THEN jsonb_build_object(
           'id', b.id, 'number', b.booking_number, 'status', b.status, 'trip_name', b.trip_name,
           'start_date', b.start_date, 'end_date', b.end_date, 'travellers', b.num_travelers,
           'total', b.total_amount, 'currency', b.currency, 'cancellation_reason', b.cancellation_reason) END,
         CASE WHEN i.id IS NOT NULL THEN jsonb_build_object(
           'id', i.id, 'status', i.status, 'trip_name', i.trip_name, 'start_date', i.start_date, 'end_date', i.end_date,
           'travellers', coalesce(i.num_travelers, nullif(coalesce(i.num_adults, 0) + coalesce(i.num_children, 0), 0))) END,
         coalesce(quoted.list, '[]'::jsonb),
         CASE WHEN e.id IS NOT NULL THEN jsonb_build_object(
           'id', e.id, 'tour', t.template_name, 'dates', e.dates, 'travellers', e.travellers, 'adults', e.adults,
           'children', e.children, 'page', e.landing_url, 'message', left(e.message, 2000), 'at', e.created_at) END,
         CASE WHEN f.id IS NOT NULL THEN jsonb_build_object(
           'id', f.id, 'dates', coalesce(f.dates_specific, f.dates_window), 'travellers', f.travelers_count,
           'days', f.trip_length_days, 'destinations', f.destinations, 'summary', left(f.brief_summary, 2000), 'at', f.received_at) END
    FROM sales_cases s
    JOIN clients c ON c.id = s.client_id
    LEFT JOIN bookings b ON b.id = s.booking_id
    LEFT JOIN itineraries i ON i.id = s.itinerary_id
    LEFT JOIN publish_enquiries e ON e.id = s.publish_enquiry_id
    LEFT JOIN tour_templates t ON t.id = e.tour_template_id
    LEFT JOIN concierge_briefs f ON f.id = s.concierge_brief_id
    -- The conversation to open; who is waiting counts for the newest case only.
    LEFT JOIN LATERAL (
      SELECT (array_agg(u.id ORDER BY u.last_message_at DESC NULLS LAST))[1] AS id,
             CASE WHEN newest.is THEN max(u.last_inbound_at) END AS last_inbound_at,
             CASE WHEN newest.is THEN min(u.awaiting_reply_since) END AS awaiting_reply_since
        FROM unified_conversations u
       CROSS JOIN (SELECT NOT EXISTS (SELECT 1 FROM sales_cases later
                                       WHERE later.client_id = s.client_id AND later.opened_at > s.opened_at) AS is) newest
       WHERE u.client_id = s.client_id AND u.tenant_id = s.tenant_id
       GROUP BY newest.is
    ) talk ON true
    LEFT JOIN LATERAL (
      SELECT jsonb_agg(jsonb_build_object(
               'id', q.id, 'number', q.quote_number, 'status', q.status, 'total', q.selling_price, 'currency', q.currency,
               'travellers', q.num_travelers, 'created_at', q.created_at, 'sent_at', q.sent_at,
               'viewed_at', coalesce(l.viewed_at, q.viewed_at), 'declined_at', l.declined_at, 'decline_reason', l.decline_reason
             ) ORDER BY q.created_at DESC) AS list
        FROM b2c_quotes q
        LEFT JOIN LATERAL (
          SELECT max(k.last_viewed_at) AS viewed_at, max(k.declined_at) AS declined_at,
                 (array_agg(k.decline_reason ORDER BY k.declined_at DESC NULLS LAST))[1] AS decline_reason
            FROM quote_links k WHERE k.quote_id = q.id AND NOT k.hide_price
        ) l ON true
       WHERE q.tenant_id = s.tenant_id
         AND (q.client_id = s.client_id OR q.itinerary_id = s.itinerary_id)
         AND s.id = (SELECT o.id FROM sales_cases o
                      WHERE o.client_id = s.client_id
                      ORDER BY coalesce(o.itinerary_id = q.itinerary_id, false) DESC,
                               (o.opened_at <= q.created_at) DESC,
                               CASE WHEN o.opened_at <= q.created_at THEN o.opened_at END DESC,
                               o.opened_at
                      LIMIT 1)
    ) quoted ON true
   WHERE s.tenant_id = p_tenant_id
     AND (p_case_id IS NULL OR s.id = p_case_id)
     AND (p_from IS NULL OR s.opened_at >= p_from)
     AND CASE p_scope
           WHEN 'open' THEN s.closed_as IS NULL AND c.status IS DISTINCT FROM 'blocked'
             AND (b.id IS NULL OR (b.status NOT IN ('cancelled', 'completed') AND b.end_date >= p_today))
           WHEN 'completed' THEN s.closed_as IS NULL AND b.id IS NOT NULL AND b.status <> 'cancelled'
             AND (b.status = 'completed' OR b.end_date < p_today)
           WHEN 'closed' THEN s.closed_as IS NOT NULL OR b.status = 'cancelled'
           WHEN 'any' THEN true
           ELSE false
         END
$$;

REVOKE ALL ON FUNCTION public.sales_board_cards(uuid, text, date, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sales_board_cards(uuid, text, date, timestamptz, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.sales_asked_at(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_first_reply(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_refresh_first_reply(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.open_sales_case(uuid, uuid, text, text, timestamptz, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_attach_trip(uuid, uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_booking_client(public.bookings) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fill_sales_cases(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_sales_case(uuid, uuid, text, text, timestamptz, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.fill_sales_cases(integer) TO service_role;
REVOKE ALL ON FUNCTION public.sales_cases_record() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_on_client() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_on_conversation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_on_failed_message() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_on_enquiry() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_on_brief() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_on_itinerary() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_on_quote() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sales_on_booking() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------- 6. the last 60 days, filled

SELECT public.fill_sales_cases(60);

COMMIT;

NOTIFY pgrst, 'reload schema';
