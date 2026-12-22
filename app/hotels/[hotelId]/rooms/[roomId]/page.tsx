import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import { GuestShell } from '@/components/guest-workspace'
import { Details, Message } from '@/components/blocks'
import { prepareBooking } from '@/app/booking-actions'
import { describeError } from '@/lib/backend'
import { amount, isId } from '@/lib/format'
import { getPrice, parseStay, stayQuery } from '@/services/hotels'

export default async function RoomPage({ params, searchParams }: { params: Promise<{ hotelId: string; roomId: string }>; searchParams: Promise<{ checkInDate?: string; checkOutDate?: string; guestCount?: string }> }) {
  const { hotelId, roomId } = await params
  if (!isId(hotelId) || !isId(roomId)) notFound()
  const stay = parseStay(await searchParams)
  if (!stay) return <GuestShell><Message title="Choose your stay" detail="Go back to the hotel to select dates and guests." action={{ href: `/hotels/${hotelId}`, label: 'Back to hotel' }}/></GuestShell>
  const draft = { hotelId: Number(hotelId), roomId: Number(roomId), ...stay }
  let price
  try { price = await getPrice(draft) } catch (error) { return <GuestShell><Message alert title="Room unavailable" detail={describeError(error, 'We couldn’t price this room for your selected stay.').message} action={{ href: `/hotels/${hotelId}?${stayQuery(stay)}`, label: 'Choose another room' }}/></GuestShell> }
  return <GuestShell crumb={`Room ${price.roomNumber}`}><Link className="back-link" href={`/hotels/${hotelId}?${stayQuery(stay)}`}><ArrowLeft size={16}/> Back to available rooms</Link><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> YOUR STAY</div><h1>{price.roomType}</h1><p>Room {price.roomNumber} is available for your selected dates.</p></div></div>
    <section className="panel stay-summary"><h2>Your price summary</h2><Details rows={[['Check-in', price.checkInDate], ['Check-out', price.checkOutDate], ['Guests', price.guestCount], [`${price.numberOfNights} night(s) × ${amount(price.pricePerNight)}`, amount(price.totalAmount)]]}/><div className="stay-total-row"><span>Total</span><strong>{amount(price.totalAmount)}</strong></div>
      <form action={prepareBooking}>{Object.entries(draft).map(([key, value]) => <input key={key} type="hidden" name={key} value={value}/>)}<button className="stay-button" type="submit">Book now</button></form><p className="workflow-message">You’ll sign in (or create an account) before the booking is placed.</p></section></GuestShell>
}
