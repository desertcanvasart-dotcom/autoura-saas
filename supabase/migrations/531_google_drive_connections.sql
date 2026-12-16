-- ============================================================================
-- 531: a company's Google Drive connection (docs/plans/GOOGLE-DRIVE.md)
-- ============================================================================
-- One Google Drive per company. The Quote Builder's cost sheets are saved
-- there as Google Sheets. Autoura asks for the drive.file permission only, so
-- it sees the files and folders it made and nothing else in that Drive.
--
-- The refresh token is a secret: the table has no policy for signed-in users
-- and no grants to them. Only the server (service role) reads or writes it;
-- the Settings page gets the address and the state, never the token.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.google_drive_connections (
  tenant_id        UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- The Google account whose Drive holds the files.
  email            TEXT NOT NULL,
  -- Sealed when TOKEN_ENCRYPTION_KEY is set (lib/token-crypto).
  refresh_token    TEXT NOT NULL,
  -- The company's main folder, made on the first save.
  root_folder_id   TEXT,
  -- Google refused the stored permission: an admin has to connect again.
  needs_reconnect  BOOLEAN NOT NULL DEFAULT false,
  connected_by     UUID,
  connected_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.google_drive_connections IS
  'The Google Drive a company saves its cost sheets to. Holds a secret: service role only.';

ALTER TABLE public.google_drive_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS google_drive_connections_service_role ON public.google_drive_connections;
CREATE POLICY google_drive_connections_service_role ON public.google_drive_connections
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

REVOKE ALL ON public.google_drive_connections FROM anon, authenticated;
GRANT ALL ON public.google_drive_connections TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
