import type { TripDocument } from '@/lib/trip-page/documents'
import t from './trip-story.module.css'

// "Your documents" on the trip page, behind the door check: the trip's
// invoices and a receipt for each payment received (lib/trip-page/documents).
// Each downloads the PDF staff would send.

export default function TripDocuments({ token, docs }: { token: string; docs: TripDocument[] }) {
  return (
    <div className={t.team}>
      <h3 className={t.teamTitle}>Your documents</h3>
      {docs.length === 0 ? (
        <p className={t.docsEmpty}>Your invoices and payment receipts will appear here as soon as we issue them.</p>
      ) : (
        <ul className={t.docs}>
          {docs.map(d => (
            <li key={`${d.kind}-${d.id}`} className={t.doc}>
              <span>
                <strong className={t.docTitle}>{d.title}</strong>
                <span className={t.docDetail}>{d.detail}</span>
              </span>
              <a className={t.teamLink} href={`/api/q/${token}/documents/${d.kind}/${d.id}`} download>Download PDF</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
