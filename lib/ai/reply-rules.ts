// The company's Writing Rules (Settings › AI & content › Writing rules) for
// the messages the AI writes to customers and partners: Suggest Reply, the
// drafts written ahead, and Polish, by email and on WhatsApp.
//
// A rule for "All" or for the channel applies. Rules shape the wording only:
// the reply features' own rules (no invented prices, dates or availability)
// still come first.

import { styleBlock, type WritingRuleRow } from './day-writer'

export type ReplyChannel = 'email' | 'whatsapp'

/** The rules for this channel, strongest first. */
export function replyRules(rules: readonly WritingRuleRow[], channel: ReplyChannel): WritingRuleRow[] {
  return rules
    .filter(r => {
      const to = r.applies_to?.length ? r.applies_to : ['all']
      return to.includes('all') || to.includes(channel)
    })
    .filter(r => r.name?.trim() && r.description?.trim())
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
}

/** The rules as prompt text (up to 12 of each kind, with their examples); '' when the company has none for this channel. */
export function replyRulesBlock(rules: readonly WritingRuleRow[], channel: ReplyChannel): string {
  const mine = replyRules(rules, channel)
  if (mine.length === 0) return ''
  const block = styleBlock(mine, []).replace(/^HOUSE STYLE\n/, '')
  return [
    `THE COMPANY'S WRITING RULES FOR ${channel === 'email' ? 'EMAILS' : 'WHATSAPP MESSAGES'}`,
    block,
    'Follow these in the reply: MUST rules always apply and AVOID rules are never broken. They are about wording and style only; they never allow inventing prices, dates, availability or other facts.',
  ].join('\n')
}

interface RulesClient {
  from: (table: 'writing_rules') => {
    select: (cols: string) => {
      eq: (col: string, v: unknown) => {
        eq: (col: string, v: unknown) => PromiseLike<{ data: unknown; error: unknown }>
      }
    }
  }
}

/** The company's rules for this channel as prompt text. A read failure writes without them. */
export async function loadReplyRulesBlock(supabase: unknown, tenantId: string, channel: ReplyChannel): Promise<string> {
  try {
    const { data, error } = await (supabase as RulesClient)
      .from('writing_rules')
      .select('name, description, rule_type, priority, applies_to, applies_to_tiers, examples, examples_json')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
    if (error) throw error
    return replyRulesBlock((data ?? []) as WritingRuleRow[], channel)
  } catch (err) {
    console.error('Writing rules for replies could not be read:', err instanceof Error ? err.message : err)
    return ''
  }
}
