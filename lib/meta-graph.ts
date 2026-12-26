// The Graph API version every call to Meta uses. v21.0 ends 2027-01-21;
// v25.0 lasts until 2028-07-29 (Meta's changelog, read 2026-12-26).
// META_GRAPH_API_VERSION overrides it.
export const GRAPH_BASE = 'https://graph.facebook.com'

export function graphVersion(): string {
  return process.env.META_GRAPH_API_VERSION || 'v25.0'
}
