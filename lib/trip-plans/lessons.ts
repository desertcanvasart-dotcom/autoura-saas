// ============================================
// What customers asked to change in their trip plans (pure)
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md, stage C: the AI's first draft of a plan is
// improved from what this company's customers changed. When a customer
// answers "I'd like changes" on the plan page, their note is kept with the
// sending (trip_plan_sends.answer_note). The newest of those notes go to the
// AI, as hints, when it writes the next plan from a conversation.
//
// Only the company's own notes, never another company's. Emails, numbers and
// links are taken out first: the AI needs what was changed, not who asked.

export const MAX_LESSONS = 15
const NOTE_MAX = 300

/** One note, with emails, phone numbers and links taken out. */
export function scrubNote(note: string): string {
  return note
    .replace(/https?:\/\/\S+|www\.\S+/gi, '[link]')
    .replace(/[^\s@,;<>()]+@[^\s@,;<>()]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '[number]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NOTE_MAX)
}

/** The notes worth giving the AI: newest first, each once, up to 15. */
export function planLessons(notes: Array<string | null | undefined>): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of notes) {
    if (typeof raw !== 'string') continue
    const note = scrubNote(raw)
    const key = note.toLowerCase()
    if (note.length < 8 || seen.has(key)) continue
    seen.add(key)
    out.push(note)
    if (out.length >= MAX_LESSONS) break
  }
  return out
}

/** The part of the AI's instructions that carries them; '' when there are none. */
export function lessonsPrompt(lessons: string[]): string {
  if (!lessons.length) return ''
  return `## WHAT THIS COMPANY'S CUSTOMERS OFTEN CHANGED IN FIRST PLANS
Earlier customers of this company asked for these changes after seeing a first plan. Use them as hints when the request leaves a choice open (pace, how long in each place, how they travel between cities, meals, free time). The request always wins: never add, remove or move anything the request decides, and never copy names, dates or numbers from these notes.
${lessons.map(l => `- ${l}`).join('\n')}`
}
