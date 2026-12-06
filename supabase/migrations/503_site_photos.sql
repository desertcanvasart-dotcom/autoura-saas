-- ============================================================================
-- 503: a photo of each site, per company (owner request 2026-12-06).
--
-- The client's quote page shows, on each day, a photo of the sites that day
-- visits. Each company adds its own photo per site on Rates → Attractions.
-- Photos are the company's own (white-label rule): nothing here is shared
-- between companies. A site is matched as map_sites matches it: match_key =
-- lib/maps/sites.ts siteKey(name, city).
--
-- Written only through the app's server (service role), managers only. Members
-- read their own company's rows. Files live in the public bucket 'site-photos',
-- one folder per company; the traveller's page shows them by public address.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.site_photos (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  match_key     TEXT NOT NULL,
  name          TEXT NOT NULL,
  city          TEXT NOT NULL,
  storage_path  TEXT NOT NULL,
  image_url     TEXT NOT NULL,
  created_by    UUID,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT site_photos_tenant_key UNIQUE (tenant_id, match_key)
);

ALTER TABLE public.site_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS site_photos_tenant_read ON public.site_photos;
CREATE POLICY site_photos_tenant_read ON public.site_photos
  FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());

DROP POLICY IF EXISTS site_photos_service_role ON public.site_photos;
CREATE POLICY site_photos_service_role ON public.site_photos
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

REVOKE INSERT, UPDATE, DELETE ON public.site_photos FROM authenticated;
REVOKE ALL ON public.site_photos FROM anon;

INSERT INTO storage.buckets (id, name, public)
VALUES ('site-photos', 'site-photos', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'storage' AND table_name = 'buckets' AND column_name = 'allowed_mime_types'
  ) THEN
    UPDATE storage.buckets
       SET allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[],
           file_size_limit = 10485760
     WHERE id = 'site-photos';
  END IF;
END $$;

COMMIT;
