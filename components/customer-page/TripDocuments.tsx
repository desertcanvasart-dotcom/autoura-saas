import type { TripDocument } from '@/lib/trip-page/documents'
import t from './trip-story.module.css'
import { TRIP_WORDS_EN, type TripWords } from '@/lib/customer-language/trip-words'

// "Your documents" on the trip page, behind the door check: the trip's
// invoices and a receipt for each payment received (lib/trip-page/documents).
// Each downloads the PDF staff would send.

export default function TripDocuments({ token, docs, w = TRIP_WORDS_EN }: { token: string; docs: TripDocument[]; w?: TripWords }) {
  return (
    <div className={t.team}>
      <h3 className={t.teamTitle}>{w.yourDocuments}</h3>
      {docs.length === 0 ? (
        <p className={t.docsEmpty}>{w.docsEmpty}</p>
      ) : (
        <ul className={t.docs}>
          {docs.map(d => (
            <li key={`${d.kind}-${d.id}`} className={t.doc}>
              <span>
                <strong className={t.docTitle}>{d.title}</strong>
                <span className={t.docDetail}>{d.detail}</span>
              </span>
              <a className={t.teamLink} href={`/api/q/${token}/documents/${d.kind}/${d.id}`} download>{w.downloadPdf}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
