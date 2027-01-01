import { msg } from '@/lib/i18n/core'

/** How sure the Copilot is of a draft, as stored on it and as the screen says it. */
export const CONFIDENCE: Record<string, string> = { high: msg('high'), medium: msg('medium'), low: msg('low') }
