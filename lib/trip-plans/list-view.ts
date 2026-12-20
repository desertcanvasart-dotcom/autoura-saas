// ============================================
// Trip plans list: how it is shown (owner, 2026-12-20)
// ============================================
// Cards (as before, the default), Table or Compact; the choice is kept on
// this browser, like the Clients page's (lib/clients/list-paging).

export type PlanView = 'cards' | 'table' | 'compact'
export const PLAN_VIEWS: PlanView[] = ['cards', 'table', 'compact']
export const PLAN_VIEW_KEY = 'autoura.trip-plans.view'

/** The stored view; anything unknown is Cards. */
export function readPlanView(raw: string | null | undefined): PlanView {
  return PLAN_VIEWS.includes(raw as PlanView) ? raw as PlanView : 'cards'
}
