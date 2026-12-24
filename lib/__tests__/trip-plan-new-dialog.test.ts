import { describe, it, expect, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileProblem, readFileText } from '@/lib/ai/file-text'

const dialog = readFileSync('components/trip-plans/NewPlanDialog.tsx', 'utf8')
const list = readFileSync('app/trip-plans/page.tsx', 'utf8')
const file = { name: 'a.pdf', type: 'application/pdf', size: 10, data: 'QQ==' }
const answer = (body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body))))

afterEach(() => vi.unstubAllGlobals())

describe('New plan asks how to start', () => {
  it('the button opens the choice instead of making an empty plan', () => {
    expect(list).toContain('onClick={() => setStarting(true)}')
    // An empty plan takes the client or the typed name chosen in the dialog.
    expect(list).toContain("onEmpty={c => create({ source: 'manual', ...(c?.id ? { client_id: c.id } : {}), ...(c?.name ? { client_name: c.name } : {}) }, 'new')}")
    expect(dialog).toContain('onClick={() => onEmpty(client)}')
  })
  it('the conversation, with its client, goes to the AI reading', () => {
    expect(dialog).toContain('stashConversation(all)')
    expect(dialog).toContain("if (client?.id) params.set('clientId', client.id)")
    // A name with no client behind it goes too.
    expect(dialog).toContain("if (client?.name) params.set('clientName', client.name)")
    expect(dialog).toContain('router.push(`/trip-plans/new?${params.toString()}`)')
  })
})

describe('reading an uploaded file', () => {
  it('refuses a type or size the route cannot read', () => {
    expect(fileProblem({ type: 'application/pdf', size: 1000 })).toBeNull()
    expect(fileProblem({ type: 'application/zip', size: 1000 })).toMatch(/Unsupported/)
    expect(fileProblem({ type: 'application/pdf', size: 33 * 1024 * 1024 })).toMatch(/too large/)
  })
  it('sends one file and returns its text', async () => {
    answer({ success: true, text: 'Two days in Cairo' })
    expect(await readFileText(file)).toBe('Two days in Cairo')
    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('/api/ai/parse-file')
    expect(JSON.parse(String(init?.body))).toEqual({ file: 'QQ==', filename: 'a.pdf', mimeType: 'application/pdf' })
  })
  it('says why when nothing could be read', async () => {
    answer({ success: false, error: 'File too large (max 32MB)' })
    await expect(readFileText(file)).rejects.toThrow('File too large (max 32MB)')
    answer({ success: true, text: '  ' })
    await expect(readFileText(file)).rejects.toThrow('No itinerary text found')
    answer('<html>')
    await expect(readFileText(file)).rejects.toThrow('Server error')
  })
})
