import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

const mig = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/535_extra_supplier_line.sql'), 'utf8')
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

describe('migration 535', () => {
  it('links a sold extra to its line only where there is no doubt, and runs twice', async () => {
    const db = new PGlite()
    await db.exec(`
      create table booking_supplier_status(id uuid primary key, tenant_id int, booking_id int, itinerary_service_id uuid, service_description text);
      create table booking_extras(id uuid primary key, tenant_id int, booking_id int, title text, status text);
      insert into booking_supplier_status values
        ('${id(1)}', 1, 1, null, 'Extra: Balloon'), ('${id(2)}', 1, 2, null, 'Extra: Dinner'),
        ('${id(3)}', 1, 2, null, 'Extra: Dinner'), ('${id(4)}', 2, 3, null, 'Extra: Ride'), ('${id(5)}', 1, 4, null, 'Extra: Lunch');
      insert into booking_extras values
        ('${id(11)}', 1, 1, 'Balloon', 'confirmed'), ('${id(12)}', 1, 2, 'Dinner', 'confirmed'),
        ('${id(13)}', 1, 3, 'Ride', 'confirmed'), ('${id(14)}', 1, 4, 'Lunch', 'offered');`)
    await db.exec(mig)
    await db.exec(mig)
    const { rows } = await db.query<{ id: string; supplier_line_id: string | null }>('select id, supplier_line_id from booking_extras order by id')
    expect(rows.map(r => r.supplier_line_id)).toEqual([id(1), null, null, null])
    await db.exec('delete from booking_supplier_status')
    expect((await db.query('select 1 from booking_extras')).rows).toHaveLength(4)
  })
})
