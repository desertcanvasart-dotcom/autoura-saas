/**
 * The count on a menu link: unread messages, proposals waiting. At the end of
 * the row, or right after the name (the support bubble covers the end of the
 * main sidebar's Settings row).
 */
export default function NavCount({ n, label, besideName = false }: { n: number; label: string; besideName?: boolean }) {
  return (
    <span
      className={`${besideName ? '' : 'ml-auto '}min-w-[22px] px-1.5 py-0.5 rounded-full bg-primary-700 text-white text-xs font-semibold leading-none text-center`}
      aria-label={`${n} ${label}`}
      title={`${n} ${label}`}
    >
      {n > 99 ? '99+' : n}
    </span>
  )
}
