import MyTrips from './MyTrips'

// On a company's trip address (trips.example.com/my-trips): the company is
// the one that owns the address. Anywhere else this page is not found.
export const dynamic = 'force-dynamic'
export const metadata = { title: 'My trips', robots: { index: false, follow: false } }

export default function MyTripsByAddress() {
  return <MyTrips companyId={null} />
}
