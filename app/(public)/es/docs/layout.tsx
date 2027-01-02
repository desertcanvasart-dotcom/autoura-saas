import { DocsFrame } from '@/app/(public)/docs/frame'
import { docFrameLabels } from '@/lib/site/docs'

// The help pages in Spanish: the same frame, handed its Spanish labels here
// on the server, so they are not added to the files every visitor downloads.
export default function SpanishDocsLayout({ children }: { children: React.ReactNode }) {
  return <DocsFrame language="es" labels={docFrameLabels('es')}>{children}</DocsFrame>
}
