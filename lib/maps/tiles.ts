// Where map pictures (tiles) come from (docs/integrations/LOCATIONS.md, decision 1).
//
// OpenStreetMap's own tile servers don't allow production use by a commercial
// app, so production uses a tile service set by two variables:
//   NEXT_PUBLIC_MAP_TILE_URL          e.g. https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png
//   NEXT_PUBLIC_MAP_TILE_ATTRIBUTION  the credit the service requires (HTML)
// With no URL set, production shows no map at all, and development falls back
// to OpenStreetMap's servers (light development use is allowed).

export interface TileSource { url: string; attribution: string }

const OSM_DEV: TileSource = {
  url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}

export function mapTiles(env: { url?: string; attribution?: string; nodeEnv?: string } = {
  // Literal process.env reads: Next inlines NEXT_PUBLIC_* only when written out.
  url: process.env.NEXT_PUBLIC_MAP_TILE_URL,
  attribution: process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION,
  nodeEnv: process.env.NODE_ENV,
}): TileSource | null {
  const url = env.url?.trim()
  if (url && /^https:\/\//.test(url)) {
    return { url, attribution: env.attribution?.trim() || OSM_DEV.attribution }
  }
  return env.nodeEnv === 'production' ? null : OSM_DEV
}
