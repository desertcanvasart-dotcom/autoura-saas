// A quote's trip name from its tour and variation.
//
// It was always "<tour> — <variation>", but variations are often named after
// their tour ("Giza, Memphis & Saqqara: Private Day Tour - Standard"), so the
// quote said the tour twice. The tour is said once: a variation whose name
// already starts with the tour's (or is the same) is used on its own.
export function quoteTripName(templateName: string | null | undefined, variationName: string | null | undefined): string | null {
  const tour = templateName?.trim() || ''
  const variation = variationName?.trim() || ''
  if (!tour) return variation || null
  if (!variation) return tour
  const fold = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')
  if (fold(variation).startsWith(fold(tour))) return variation
  if (fold(tour).startsWith(fold(variation))) return tour
  return `${tour} — ${variation}`
}
