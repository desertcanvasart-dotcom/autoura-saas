-- ============================================================================
-- 524 — Link Sawa departures to their tours
-- ============================================================================
-- The departure mirror (migration 230, /api/webhooks/departures) brings Sawa's
-- departures into the Sawa Tours company, but each one arrives with no tour:
-- tour_departures.template_id stays empty because nothing says which Autoura
-- tour a Sawa product is.
--
-- This gives tour_templates the same origin tag tour_departures already has
-- (external_source + external_id), and fills it in for 19 of the 20 Sawa tours that
-- exist in Autoura today, matched by title against sawa.tours on 11 Dec 2026.
-- Sawa now sends its product id with every departure; the mirror uses the tag
-- to set template_id.
--
-- Not linked: SAWA-P-CAIRO-LUXOR-4-DAY-DISCOVERY (no such product on
-- sawa.tours any more). Sawa products with no Autoura tour stay unlinked until
-- a tour is made for them.

BEGIN;

ALTER TABLE public.tour_templates
  ADD COLUMN IF NOT EXISTS external_source TEXT,
  ADD COLUMN IF NOT EXISTS external_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_tour_templates_external
  ON public.tour_templates (tenant_id, external_source, external_id)
  WHERE external_source IS NOT NULL;

COMMENT ON COLUMN public.tour_templates.external_id IS
  'Product id in the origin system named by external_source (e.g. a Sawa tour_products.id). NULL = native Autoura tour.';

-- Sawa Tours company only; each row is matched by its own code, so re-running
-- changes nothing.
UPDATE public.tour_templates t
   SET external_source = 'sawa', external_id = m.sawa_id
  FROM (VALUES
    ('SAWA-P-NILE-DISCOVERY-4-DAY-CRUISE-ASWAN-LUXOR',     'pkg_nile_discovery_4_day_cruise_from_msujxkj7'),
    ('SAWA-P-NILE-MAJESTY-5-DAY-CRUISE-FROM-LUXOR',        'pkg_nile_majesty_luxor_5d'),
    ('SAWA-P-EGYPT-END-TO-END-CAIRO-NILE-HURGHADA',        'pkg_egypt_end_to_end_cairo_nile_crui_msj33v2z'),
    ('SAWA-P-EGYPT-IN-DEPTH-9-DAY-NILE-CRUISE-CAIRO',      'pkg_egypt_nile_cruise_9d'),
    ('SAWA-T-FULL-DAY-MINYA-ARCHAEOLOGICAL-TOUR-FROM-CAI', 'pkg_full_day_minya_archaeological_to_msm1lioi'),
    ('SAWA-T-FAYOUM-OASIS-MEIDUM-HAWARA-PYRAMIDS-FULL-DA', 'tour_fayoum_oasis_meidum_hawara_pyram_msm1rqk7'),
    ('SAWA-T-ASWAN-HIGHLIGHTS-UNFINISHED-OBELISK-HIGH-DA', 'tour_aswan_highlights_unfinished_obel_mq40h29k'),
    ('SAWA-T-GIZA-PYRAMIDS-SPHINX-GRAND-EGYPTIAN-MUSEUM',  'tour_giza_pyramids_sphinx_the_grand_e_mq41k335'),
    ('SAWA-T-KOM-OMBO-EDFU-ESNA-DOWNRIVER-FROM-ASWAN-TO',  'tour_kom_ombo_edfu_esna_downriver_fro_ms4fly0m'),
    ('SAWA-T-LUXOR-TO-ASWAN-ESNA-EDFU-KOM-OMBO-TEMPLE-RO', 'tour_luxor_to_aswan_esna_edfu_kom_omb_mq41ke7h'),
    ('SAWA-T-GRAND-WEST-BANK-TOMBS-TEMPLES-DEIR-EL-MEDIN', 'tour_the_grand_west_bank_tombs_temple_mq41kaab'),
    ('SAWA-TOUR-LUXOR-IN-DEPTH-EAST-WEST-BANK-FULL-DAY',   'tour_luxor_in_depth_east_west_bank_fu_mq41k8ks'),
    ('SAWA-TOUR-LUXOR-TO-ASWAN-EDFU-KOM-OMBO-TEMPLE-ROAD', 'tour_luxor_to_aswan_edfu_kom_ombo_tem_mq40h77c'),
    ('SAWA-T-MEMPHIS-SAQQARA-DAHSHUR-BIRTH-PYRAMID-FROM',  'tour_memphis_saqqara_dahshur_birth_of_mq41k505'),
    ('SAWA-T-ASWAN-TO-ABU-SIMBEL-TEMPLES-RAMSES-II-NEFER', 'tour_aswan_to_abu_simbel_temples_of_r_mq40h4p7'),
    ('SAWA-T-CAIRO-TO-ALEXANDRIA-MEDITERRANEAN-DAY-TOUR',  'tour_cairo_to_alexandria_the_mediterr_mq41k6qb'),
    ('SAWA-T-WHALE-VALLEY-WADI-EL-RAYAN-FAYOUM-DESERT-SA', 'tour_whale_valley_wadi_el_rayan_fayou_msw1p4gy'),
    ('SAWA-TOUR-DENDERA-ABYDOS-FAR-TEMPLES-NORTH-LUXOR',   'tour_dendera_abydos_the_far_temples_n_mq41kc7l'),
    ('LUXOR-HIGHLIGHTS-HURGHADA-GROUP',                    'tour_luxor_highlights_from_hurghada')
  ) AS m(code, sawa_id)
 WHERE t.tenant_id = '3b105838-ece7-4672-b3fe-5a1af9764f7d'
   AND t.template_code = m.code
   AND t.external_source IS NULL;

-- Departures already mirrored: attach them to their tours now. Their Sawa
-- product id is not stored on tour_departures, so this matches on the tour
-- name the mirror wrote; the next sync from Sawa sets it by id regardless.
UPDATE public.tour_departures d
   SET template_id = t.id
  FROM public.tour_templates t
 WHERE d.tenant_id = '3b105838-ece7-4672-b3fe-5a1af9764f7d'
   AND d.external_source = 'sawa'
   AND d.template_id IS NULL
   AND t.tenant_id = d.tenant_id
   AND t.external_source = 'sawa'
   AND lower(t.template_name) = lower(d.tour_name);

COMMIT;

-- Post-check (Sawa Tours):
--   SELECT count(*) FROM tour_templates
--    WHERE tenant_id = '3b105838-ece7-4672-b3fe-5a1af9764f7d' AND external_source = 'sawa';   -- 19
--   SELECT external_id, tour_name, template_id IS NOT NULL AS linked FROM tour_departures
--    WHERE tenant_id = '3b105838-ece7-4672-b3fe-5a1af9764f7d' ORDER BY start_date;
