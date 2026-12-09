// Where a company's travellers sign in (docs/plans/TRAVELLER-ACCOUNT.md).
// No imports: Settings › Customer pages uses it in the browser, and the
// sign-in rules (lib/traveller-accounts.ts, server only) re-export it.

/** Its trip address when it has one, else the app's own with the company in the path. */
export function myTripsUrl(base: string, tenantId: string, onTripAddress: boolean): string {
  const b = base.replace(/\/+$/, '')
  return onTripAddress ? `${b}/my-trips` : `${b}/my-trips/${tenantId}`
}
