// ============================================
// Where a line of Japanese or Chinese may break
// ============================================
// Neither puts spaces between words, so a PDF library sees one long word: it
// ran off the page or was cut anywhere, a line starting with "。". A line may
// break between any two characters, except before a closing mark or a small
// kana and after an opening bracket. Latin words and numbers stay whole.

const WIDE = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/
const NEVER_FIRST = /^[、。，．・：；？！ー～％）」』】〕〉》々ゝゞ…ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ,.!?:;%)\]]/
const NEVER_LAST = /[（「『【〔〈《([]$/

export const hasWideText = (text: string) => WIDE.test(text)

/** The pieces a line may be broken between, in order; together they are the text. */
export function lineUnits(text: string): string[] {
  const units: string[] = []
  for (const piece of text.match(/[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]|[^\u3000-\u30ff\u3400-\u9fff\uff00-\uffef\s]+|\s+/g) ?? []) {
    const last = units.length - 1
    if (last >= 0 && (NEVER_FIRST.test(piece) || NEVER_LAST.test(units[last]))) units[last] += piece
    else units.push(piece)
  }
  return units
}

/**
 * A word as react-pdf is told it may be broken. An empty piece is a place to
 * break without a hyphen. react-pdf hands kanji, kana and Latin over as words
 * of their own, so one also follows the word, unless it ends in an opening bracket.
 */
export function breakablePieces(word: string): string[] {
  if (!hasWideText(word)) return [word]
  const pieces = lineUnits(word).flatMap(u => [u, ''])
  return NEVER_LAST.test(word) ? pieces.slice(0, -1) : pieces
}

/** The text in lines no wider than `width`. */
export function wrapWide(text: string, width: number, measure: (s: string) => number): string[] {
  return text.split(/\r?\n/).flatMap(line => {
    const lines = ['']
    for (const unit of lineUnits(line)) {
      const now = lines[lines.length - 1]
      if (now && measure((now + unit).trimEnd()) > width) lines.push(unit.trimStart())
      else lines[lines.length - 1] = now + unit
    }
    return lines.map(l => l.trimEnd())
  })
}
