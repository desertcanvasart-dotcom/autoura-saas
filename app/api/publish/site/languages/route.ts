import { withActor, jsonBody } from '@/lib/publish/admin-route'
import { setSiteLanguages } from '@/lib/publish/admin'

// Set the website's languages ({ languages: ['en', 'es', 'ja'] }): English
// first, then any number more (migration 477). Managers.
export async function POST(request: Request) {
  const body = await jsonBody(request)
  return withActor('manage', (db, actor) => setSiteLanguages(db, actor, body.languages))
}
