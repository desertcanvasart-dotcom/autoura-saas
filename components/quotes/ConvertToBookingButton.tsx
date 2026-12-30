'use client'

// ============================================
// Convert to Booking — one button for both quote pages
// ============================================
// A quote converts once. The button used to stay live after that, with no way
// to the booking it made; and a quote with unpriced services was refused with
// "confirm booking it as it is" and no way to confirm. Now: an existing
// booking is linked instead of the button, and a refusal for missing prices
// asks before booking the quote as it is (allow_incomplete).

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookOpen, Loader2 } from 'lucide-react'
import { createClient } from '@/app/supabase'
import { showToast } from '@/app/contexts/ToastContext'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { postBooking } from '@/lib/bookings/post-booking'

interface Props {
  quoteId: string
  quoteType: 'b2c' | 'b2b'
  quoteNumber: string
  status: string
}

export default function ConvertToBookingButton({ quoteId, quoteType, quoteNumber, status }: Props) {
  const router = useRouter()
  const dialog = useConfirmDialog()
  const { t, say } = useQuoteWords()
  const [converting, setConverting] = useState(false)
  const [booking, setBooking] = useState<{ id: string; booking_number: string | null } | null>(null)

  useEffect(() => {
    let live = true
    createClient()
      .from('bookings')
      .select('id, booking_number')
      .eq('quote_id', quoteId)
      .eq('quote_type', quoteType)
      .limit(1)
      .then(({ data }) => { if (live) setBooking(data?.[0] ?? null) })
    return () => { live = false }
  }, [quoteId, quoteType])

  const convert = async () => {
    if (!(await dialog.confirm({
      message: t('Create a booking from quote {number}? A quote can only be converted once.', { number: quoteNumber }),
      confirmText: t('Create booking'),
    }))) return
    setConverting(true)
    try {
      const answer = await postBooking({ quote_id: quoteId, quote_type: quoteType }, dialog.confirm, say)
      if (!answer) { setConverting(false); return }
      const { res, data } = answer
      if (!res.ok || !data.success) {
        // Already booked: show where.
        if (data.booking_id) setBooking({ id: data.booking_id, booking_number: data.booking_number ?? null })
        showToast('error', t(data.error || 'Failed to create booking'))
        setConverting(false)
        return
      }
      showToast('success', t('Booking created'))
      router.push(`/bookings/${data.data.id}`)
    } catch {
      showToast('error', t('Failed to create booking'))
      setConverting(false)
    }
  }

  if (booking) {
    return (
      <Link
        href={`/bookings/${booking.id}`}
        className="h-10 px-4 whitespace-nowrap shrink-0 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-[#566b3c] inline-flex items-center justify-center gap-2"
      >
        <BookOpen className="w-4 h-4" />
        {t('View booking')}{booking.booking_number ? ` ${booking.booking_number}` : ''}
      </Link>
    )
  }

  return (
    <button
      type="button"
      onClick={convert}
      disabled={converting || status !== 'accepted'}
      title={status !== 'accepted' ? t('Only accepted quotes can be converted — set the status to Accepted first') : t('Create a booking from this quote')}
      className="h-10 px-4 whitespace-nowrap shrink-0 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-[#566b3c] inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:border disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400"
    >
      {converting ? (
        <><Loader2 className="w-4 h-4 animate-spin" />{t('Converting...')}</>
      ) : (
        <><BookOpen className="w-4 h-4" />{t('Convert to Booking')}</>
      )}
    </button>
  )
}
