// Who may change the block library: the same people who keep the agency's
// vocabulary and attraction names.
import { msg } from '@/lib/i18n/core'

export const BLOCK_WRITE_ROLES = ['owner', 'admin']
export const BLOCK_WRITE_DENIED = msg('Only an owner or admin can change the day blocks.')
export const BLOCK_COLS =
  'id, code, name, shorthand, day_type, city, to_city, night, night_place, attractions, photo_stops, guide, meals, transport, assistance, optional_extras, description, notes, source, land_package_id, land_package_day, is_active, updated_at'
