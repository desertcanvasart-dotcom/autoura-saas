'use client'

import { Lightbulb } from 'lucide-react'
// The top bar and the sidebar are drawn by ./frame, from the one contents
// list (./toc) the /docs index also renders.
import { DocsFrame } from './frame'

// A picture still to be taken. It shows nothing: readers used to see empty
// "Screenshot: …" boxes. The caption stays in the page as the note of what to take.
export function ScreenshotPlaceholder(_props: { caption: string }) {
  return null
}

export function DocScreenshot({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="my-6">
      <img
        src={src}
        alt={alt}
        className="w-full border border-gray-200 rounded-lg shadow-sm"
        loading="lazy"
      />
      <p className="text-xs text-gray-400 mt-2 text-center">{alt}</p>
    </div>
  )
}

export function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-4 bg-green-50 border-l-4 border-green-500 rounded-r-lg p-4">
      <div className="flex items-start gap-2">
        <Lightbulb className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-green-800">{children}</div>
      </div>
    </div>
  )
}

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <DocsFrame>{children}</DocsFrame>
}
