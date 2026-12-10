'use client'

// The booked trip page's wording for the forms inside it (the door check,
// travellers' details, documents, options): one provider instead of passing
// it down every level. Without a provider (the traveller's own /portal link)
// the forms read English, as before.

import { createContext, useContext } from 'react'
import { TRIP_WORDS_EN, type TripWords } from '@/lib/customer-language/trip-words'

const Words = createContext<TripWords>(TRIP_WORDS_EN)

export function TripWordsProvider({ words, children }: { words: TripWords; children: React.ReactNode }) {
  return <Words.Provider value={words}>{children}</Words.Provider>
}

export const useTripWords = () => useContext(Words)
