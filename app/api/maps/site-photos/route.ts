// /api/maps/site-photos — a photo of each site, per company (migration 503).
// The client's quote page shows them on the days that visit the site
// (lib/maps/site-photos.ts).
//
// GET                                  → { data: { key, name, city, url }[] }  (this company's)
// POST multipart { name, city, file }  → add or replace a site's photo        (managers)
// DELETE ?name=&city=                  → remove it                            (managers)
// A company may only add a photo for a site in its own entrance fees.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { siteKey } from '@/lib/maps/sites'
import { SITE_PHOTOS_BUCKET, SITE_PHOTO_MAX_BYTES, SITE_PHOTO_TYPES } from '@/lib/maps/site-photos'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'

export const dynamic = 'force-dynamic'

const fail = (error: string, status: number) => NextResponse.json({ success: false, error }, { status })

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return fail(auth.error, auth.status)
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { data, error } = await createAdminClient().from('site_photos')
    .select('match_key, name, city, image_url').eq('tenant_id', auth.tenant_id!)
  if (error) return fail(error.message, 500)
  return NextResponse.json({
    success: true,
    data: (data ?? []).map(r => ({ key: r.match_key, name: r.name, city: r.city, url: r.image_url })),
  }, { headers: { 'Cache-Control': 'no-store' } })
}

/** The site must be one of the company's own entrance-fee lines. */
async function ownSite(tenantId: string, key: string): Promise<boolean | 'error'> {
  const { data, error } = await fetchAllPages((from, to) =>
    createAdminClient().from('entrance_fees').select('attraction_name, city').eq('tenant_id', tenantId).order('id').range(from, to))
  if (error) return 'error'
  return data.some(l => siteKey(l.attraction_name, l.city) === key)
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return fail(auth.error, auth.status)
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const tenantId = auth.tenant_id!

  const form = await request.formData().catch(() => null)
  const name = String(form?.get('name') ?? '').trim()
  const city = String(form?.get('city') ?? '').trim()
  const file = form?.get('file')
  if (!name || !city) return fail(msg('name and city are required'), 400)
  if (!(file instanceof Blob)) return fail(msg('Choose a photo.'), 400)
  const ext = SITE_PHOTO_TYPES[file.type]
  if (!ext) return fail(msg('Choose a PNG, JPEG, WebP or AVIF photo.'), 400)
  if (file.size > SITE_PHOTO_MAX_BYTES) return fail(msg('Photos must be under 10 MB.'), 400)

  const key = siteKey(name, city)
  const own = await ownSite(tenantId, key)
  if (own === 'error') return fail(msg('Could not read your entrance fees.'), 500)
  if (!own) return fail(msg('That site is not in your entrance fees.'), 404)

  const admin = createAdminClient()
  const path = `${tenantId}/${crypto.randomUUID()}.${ext}`
  const bytes = await file.arrayBuffer()
  const { error: upErr } = await admin.storage.from(SITE_PHOTOS_BUCKET)
    .upload(path, bytes, { contentType: file.type, cacheControl: '31536000', upsert: false })
  if (upErr) return fail(`The photo could not be uploaded: ${upErr.message}`, 500)
  const url = admin.storage.from(SITE_PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl

  const { data: prior } = await admin.from('site_photos').select('storage_path')
    .eq('tenant_id', tenantId).eq('match_key', key).maybeSingle()
  const { error } = await admin.from('site_photos').upsert({
    tenant_id: tenantId, match_key: key, name, city, storage_path: path, image_url: url,
    created_by: auth.user!.id, updated_at: new Date().toISOString(),
  }, { onConflict: 'tenant_id,match_key' })
  if (error) {
    await admin.storage.from(SITE_PHOTOS_BUCKET).remove([path])
    return fail(error.message, 500)
  }
  // The replaced photo's file goes; the row now points at the new one.
  if (prior?.storage_path && prior.storage_path !== path) {
    await admin.storage.from(SITE_PHOTOS_BUCKET).remove([prior.storage_path])
  }
  return NextResponse.json({ success: true, data: { key, name, city, url } })
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return fail(auth.error, auth.status)
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const name = request.nextUrl.searchParams.get('name')?.trim() ?? ''
  const city = request.nextUrl.searchParams.get('city')?.trim() ?? ''
  if (!name || !city) return fail(msg('name and city are required'), 400)

  const admin = createAdminClient()
  const key = siteKey(name, city)
  const { data: row } = await admin.from('site_photos').select('storage_path')
    .eq('tenant_id', auth.tenant_id!).eq('match_key', key).maybeSingle()
  if (!row) return NextResponse.json({ success: true })
  const { error } = await admin.from('site_photos').delete().eq('tenant_id', auth.tenant_id!).eq('match_key', key)
  if (error) return fail(error.message, 500)
  await admin.storage.from(SITE_PHOTOS_BUCKET).remove([row.storage_path])
  return NextResponse.json({ success: true })
}
