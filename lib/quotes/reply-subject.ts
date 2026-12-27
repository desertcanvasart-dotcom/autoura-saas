// The subject that keeps an email in its thread. Shared with the Send window, so no server code here.

export const bareSubject = (s: string) => s.replace(/^(\s*(re|fwd?|aw|rv|sv|tr)\s*:\s*)+/i, '').replace(/\s+/g, ' ').trim().toLowerCase()
export const replySubject = (s: string) => (/^\s*re\s*:/i.test(s) ? s.trim() : `Re: ${s.trim()}`)
export const sameSubject = (a: string, b: string) => bareSubject(a) !== '' && bareSubject(a) === bareSubject(b)
