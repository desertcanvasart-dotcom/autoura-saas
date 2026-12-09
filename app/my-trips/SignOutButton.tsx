'use client'

import { useRouter } from 'next/navigation'
import st from './my-trips.module.css'

export default function SignOutButton({ company }: { company: string }) {
  const router = useRouter()
  return (
    <button
      className={st.link} type="button"
      onClick={async () => {
        await fetch('/api/traveller-auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company }) }).catch(() => null)
        router.refresh()
      }}
    >
      Sign out
    </button>
  )
}
