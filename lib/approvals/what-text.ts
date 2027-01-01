// What an agent asks to do is stored as one English line when it is proposed
// (lib/agents/intents, rate-intents, past-client). This says the same line in
// the reader's language; a line it does not know stays as it is.

import { msg, type Words } from '@/lib/i18n/core'

const LINES: Array<[RegExp, string, string[]]> = [
  [/^Send quote (.+) by (email|WhatsApp)$/, msg('Send quote {quote} by {channel}'), ['quote', 'channel']],
  [/^Remind (.+) about (.+) by (email|WhatsApp)$/, msg('Remind {supplier} about {service} by {channel}'), ['supplier', 'service', 'channel']],
  [/^Ask (.+) about (.+) by (email|WhatsApp)$/, msg('Ask {supplier} about {service} by {channel}'), ['supplier', 'service', 'channel']],
  [/^Tell (.+) that (.+) is no longer needed$/, msg('Tell {supplier} that {service} is no longer needed'), ['supplier', 'service']],
  [/^Write to (.+) about (.+)$/, msg('Write to {supplier} about {service}'), ['supplier', 'service']],
  [/^Remind (.+) \((.+)\)$/, msg('Remind {supplier} ({reference})'), ['supplier', 'reference']],
  [/^Reply to (.+) \((.+)\)$/, msg('Reply to {supplier} ({reference})'), ['supplier', 'reference']],
  [/^Email (.+) about a new trip$/, msg('Email {name} about a new trip'), ['name']],
]

export function whatText(line: string, t: Words['t']): string {
  for (const [shape, text, names] of LINES) {
    const found = shape.exec(line)
    if (found) return t(text, Object.fromEntries(names.map((n, i) => [n, n === 'channel' || found[i + 1] === 'the supplier' ? t(found[i + 1]) : found[i + 1]])))
  }
  return line
}
