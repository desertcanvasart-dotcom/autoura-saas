import { DocsFrame } from '@/app/(public)/docs/frame'
import { docFrameLabels } from '@/lib/site/docs'

// The help pages in French: the same frame, handed its French labels here
// on the server, so they are not added to the files every visitor downloads.
export default function FrenchDocsLayout({ children }: { children: React.ReactNode }) {
  return <DocsFrame language="fr" labels={docFrameLabels('fr')}>{children}</DocsFrame>
}
