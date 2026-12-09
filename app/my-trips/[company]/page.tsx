import MyTrips from '../MyTrips'

// On the app's own address: /my-trips/<company id>. On a trip address only
// that company's own id opens (lib/traveller-session.ts travellerCompany).
export const dynamic = 'force-dynamic'
export const metadata = { title: 'My trips', robots: { index: false, follow: false } }

export default async function MyTripsByCompany({ params }: { params: Promise<{ company: string }> }) {
  const { company } = await params
  return <MyTrips companyId={company} />
}
