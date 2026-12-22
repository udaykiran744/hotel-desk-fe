import { redirect } from 'next/navigation'
import { GuestShell } from '@/components/guest-workspace'
import { BookingForm } from '@/components/booking-form'
import { Details, Message } from '@/components/blocks'
import { getAccount } from '@/lib/account'
import { getDraft } from '@/lib/booking-draft'
import { describeError } from '@/lib/backend'
import { amount } from '@/lib/format'
import { getPrice, stayQuery } from '@/services/hotels'
import { discardDraft } from '@/app/booking-actions'
import { signOut } from '@/app/actions'

export default async function ReviewPage() {
  const account = await getAccount()
  if (!account) redirect('/signin?next=/customer/review')
  if (account.role !== 'customer') return <GuestShell crumb="Review"><div className="access-panel"><h1>Customer account required</h1><p>You&apos;re signed in as {account.email}. Sign out and use a customer account to book.</p><form action={signOut}><button className="stay-button">Sign out</button></form></div></GuestShell>
  const draft = await getDraft()
  if (!draft) return <GuestShell crumb="Review"><Message title="No stay selected" detail="Choose a room and dates to start your booking." action={{ href: '/', label: 'Explore hotels' }}/></GuestShell>
  let price
  try { price = await getPrice(draft) } catch (error) { return <GuestShell crumb="Review"><Message alert title="Room no longer available" detail={describeError(error, 'We couldn’t recheck this stay.').message} action={{ href: `/hotels/${draft.hotelId}?${stayQuery(draft)}`, label: 'Choose another room' }}/></GuestShell> }
  return <GuestShell crumb="Review"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> ALMOST THERE</div><h1>Review your stay</h1><p>Signed in as {account.email}</p></div></div>
    <section className="panel stay-summary"><h2>{price.roomType} · Room {price.roomNumber}</h2><Details rows={[['Check-in', price.checkInDate], ['Check-out', price.checkOutDate], ['Guests', price.guestCount], [`${price.numberOfNights} night(s) × ${amount(price.pricePerNight)}`, amount(price.totalAmount)]]}/><div className="stay-total-row"><span>Total</span><strong>{amount(price.totalAmount)}</strong></div>
      <p className="workflow-message">Confirming places a 10-minute hold on this room. Complete payment from the booking page to confirm it.</p><BookingForm/><form action={discardDraft}><button type="submit" className="workflow-secondary">Discard this stay</button></form></section></GuestShell>
}
