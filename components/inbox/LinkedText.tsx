import { Fragment } from 'react'
import { splitLinks } from '@/lib/email/linkify'

/** Plain text with its web addresses, emails and phone numbers clickable. */
export default function LinkedText({ text }: { text: string | null | undefined }) {
  return (
    <>
      {splitLinks(text ?? '').map((p, i) => p.href
        ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 break-words">{p.text}</a>
        : <Fragment key={i}>{p.text}</Fragment>)}
    </>
  )
}
