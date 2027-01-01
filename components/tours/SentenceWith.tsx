// One sentence with a styled part inside it. The sentence stays whole for the
// translator, who decides where the {part} goes.

import { Fragment, type ReactNode } from 'react'

export function SentenceWith({ text, parts }: { text: string; parts: Record<string, ReactNode> }) {
  return (
    <>
      {text.split(/(\{\w+\})/).map((piece, i) => {
        const name = /^\{(\w+)\}$/.exec(piece)?.[1]
        return <Fragment key={i}>{name && name in parts ? parts[name] : piece}</Fragment>
      })}
    </>
  )
}
