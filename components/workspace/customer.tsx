import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, CalendarCheck, CalendarDays, CircleDollarSign, Clock, DoorOpen, Hotel as HotelIcon } from 'lucide-react'
import type { Account } from '@/lib/account'
import { load } from '@/lib/backend'
import { amount, dateTime, isRef, label } from '@/lib/format'
import { roles, workspaceHref } from '@/lib/navigation'
import { bookingStatuses, type BookingStatus, type CursorPage, type CustomerBooking, type CustomerProfile, type Payment } from '@/lib/types'
import { getAvailableHotels } from '@/services/hotels'
import { CardGrid, CardLink, Chips, Details, Message, PageHeading, SectionTitle, StatCard, StatusPill } from '@/components/blocks'
import { CatalogPager, CatalogResults, CatalogSearch } from '@/components/guest-workspace'
import { ActionForm } from '@/components/action-form'
import { Fields, TextField } from '@/components/form-fields'
import { PaymentForm } from '@/components/payment-form'
import { cancelBooking, confirmPayment, updateProfile } from '@/app/workspace-actions'
import type { Query } from '@/app/[role]/[[...section]]/page'

const href = (path = '', params: Record<string, string | number | undefined> = {}) => workspaceHref('customer', path, params)
const bookingHref = (ref: string) => href(`bookings/${encodeURIComponent(ref)}`)
const cancellable: BookingStatus[] = ['PENDING', 'HELD', 'CONFIRMED']

function Heading({ slug }: { slug: string }) {
  const item = roles.customer.items.find(entry => entry.slug === slug)!
  return <PageHeading eyebrow={roles.customer.short} title={item.label} description={item.description}/>
}

function BookingCards({ items, cta = 'View booking' }: { items: CustomerBooking[]; cta?: string }) {
  return <CardGrid>{items.map(booking => <CardLink key={booking.bookingRef} href={bookingHref(booking.bookingRef)} icon={CalendarDays} title={booking.hotelName} status={booking.bookingStatus} lines={[`${booking.checkInDate} → ${booking.checkOutDate}`, `Room ${booking.roomNumber} · ${booking.guestCount} guest(s) · ${amount(booking.totalAmount)}`, <span key="ref" className="muted-label">{booking.bookingRef}</span>]} cta={cta}/>)}</CardGrid>
}

async function Overview({ account }: { account: Account }) {
  const result = await load<CursorPage<CustomerBooking>>(account, '/api/me/bookings?limit=100')
  if (!result.ok) return <><Heading slug=""/><Message alert title="Your bookings could not be loaded" detail={result.message}/></>
  const items = result.data.items, count = (status: BookingStatus) => items.filter(item => item.bookingStatus === status).length
  const today = new Date().toISOString().slice(0, 10)
  const upcoming = items.filter(item => ['HELD', 'CONFIRMED', 'CHECKED_IN'].includes(item.bookingStatus) && item.checkOutDate >= today).slice(0, 3)
  return <><Heading slug=""/>
    <div className="stat-grid four">
      <StatCard href={href('bookings', { status: 'HELD' })} icon={Clock} label="Awaiting payment" value={count('HELD')} hint="Holds expire after 10 minutes"/>
      <StatCard href={href('bookings', { status: 'CONFIRMED' })} icon={CalendarCheck} label="Confirmed stays" value={count('CONFIRMED')} hint="Ready for check-in"/>
      <StatCard href={href('bookings', { status: 'CHECKED_IN' })} icon={DoorOpen} label="Currently staying" value={count('CHECKED_IN')} hint="Checked in"/>
      <StatCard href={href('bookings')} icon={CalendarDays} label="All bookings" value={result.data.nextCursor ? '100+' : items.length} hint="Full history"/>
    </div>
    <SectionTitle title="Upcoming stays" description="Your next trips at a glance." action={<Link className="hero-link" href={href('hotels')}>Find a new stay <ArrowRight size={15}/></Link>}/>
    {upcoming.length ? <BookingCards items={upcoming}/> : <Message icon={HotelIcon} title="No upcoming stays" detail="Browse hotels and book a room to see it here." action={{ href: href('hotels'), label: 'Explore hotels' }}/>}
  </>
}

async function Hotels({ query }: { query: Query }) {
  const page = query.page && /^\d{1,5}$/.test(query.page) ? Number(query.page) : 0
  const filters = { search: query.search ?? '', location: query.location ?? '' }
  const result = await getAvailableHotels(page, filters)
  return <><Heading slug="hotels"/><div className="panel search-panel"><CatalogSearch action={href('hotels')} search={filters.search} location={filters.location}/></div>
    <section id="hotels" className="section-gap"><CatalogResults result={result}/><CatalogPager result={result} base={href('hotels')} filters={filters}/></section></>
}

async function Bookings({ account, query, slug }: { account: Account; query: Query; slug: 'bookings' | 'payments' }) {
  const status = bookingStatuses.includes(query.status as BookingStatus) ? query.status as BookingStatus : undefined
  const cursor = query.cursor && /^[1-9]\d{0,15}$/.test(query.cursor) ? query.cursor : undefined
  const params = new URLSearchParams({ limit: '12' }); if (status) params.set('status', status); if (cursor) params.set('cursor', cursor)
  const result = await load<CursorPage<CustomerBooking>>(account, `/api/me/bookings?${params}`)
  const filters = [{ href: href(slug), label: 'All', active: !status }, ...(['HELD', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'EXPIRED'] as BookingStatus[]).map(value => ({ href: href(slug, { status: value }), label: label(value), active: status === value }))]
  return <><Heading slug={slug}/><Chips items={filters}/>
    {!result.ok ? <Message alert title="Bookings could not be loaded" detail={result.message}/> : result.data.items.length === 0 ? <Message title={status ? `No ${label(status).toLowerCase()} bookings` : 'No bookings yet'} detail="Your bookings will appear here once you reserve a room." action={{ href: href('hotels'), label: 'Explore hotels' }}/> : <>
      <BookingCards items={result.data.items} cta={slug === 'payments' ? 'View payments' : 'View booking'}/>
      <nav className="section-title" aria-label="Booking pages">{cursor ? <Link className="hero-link" href={href(slug, { status })}>Back to latest</Link> : <span/>}{result.data.nextCursor && <Link className="hero-link" href={href(slug, { status, cursor: result.data.nextCursor })}>Older bookings <ArrowRight size={15}/></Link>}</nav>
    </>}</>
}

async function BookingDetail({ account, bookingRef, query }: { account: Account; bookingRef: string; query: Query }) {
  if (!isRef(bookingRef)) notFound()
  const [result, payments] = await Promise.all([
    load<CustomerBooking>(account, `/api/me/bookings/${encodeURIComponent(bookingRef)}`),
    load<Payment[]>(account, `/api/payments/bookings/${encodeURIComponent(bookingRef)}`),
  ])
  const back = { href: href('bookings'), label: 'My bookings' }
  if (!result.ok) { if (result.status === 404) notFound(); return <><PageHeading eyebrow="Booking" title="Booking unavailable" back={back}/><Message alert title="This booking could not be loaded" detail={result.message}/></> }
  const booking = result.data, held = booking.bookingStatus === 'HELD'
  const openPayments = payments.ok ? payments.data.filter(payment => payment.paymentStatus === 'INITIATED' || payment.paymentStatus === 'PENDING') : []
  return <><PageHeading eyebrow="Booking details" title={booking.hotelName} back={back} description={<>Reference {booking.bookingRef}</>} aside={<StatusPill value={booking.bookingStatus}/>}/>
    {query.created && held && <p className="workflow-message notice" role="status">Your room is on hold. Start and confirm a payment before the hold expires to secure it.</p>}
    {query.paid && booking.bookingStatus === 'CONFIRMED' && <p className="workflow-message notice" role="status">Payment confirmed — your booking is confirmed.</p>}
    <div className="lower-grid">
      <section className="panel stay-summary"><h2>Your stay</h2><Details rows={[['Hotel', <Link key="h" className="hotel-card-link inline" href={`/hotels/${booking.hotelId}`}>{booking.hotelName}</Link>], ['Room', booking.roomNumber], ['Check-in', booking.checkInDate], ['Check-out', booking.checkOutDate], ['Guests', booking.guestCount], ['Status', label(booking.bookingStatus)]]}/>
        <div className="stay-total-row"><span>Total</span><strong>{amount(booking.totalAmount)}</strong></div>
        {held && booking.expiresAt && <p className="workflow-message"><Clock size={14} className="inline-icon"/> Hold expires at {dateTime(booking.expiresAt)} (hotel time).</p>}
        {cancellable.includes(booking.bookingStatus) && <ActionForm action={cancelBooking.bind(null, booking.bookingRef)} submitLabel="Cancel booking" pendingLabel="Cancelling…" variant="secondary" confirm="Cancel this booking? This cannot be undone."/>}
      </section>
      <section className="panel stay-summary" id="payments"><h2>Payment</h2>
        {held ? <><p>Payments here use the backend’s mock gateway: start a payment, then confirm it to mark the booking confirmed. No money is collected.</p>{openPayments.length === 0 && <PaymentForm bookingRef={booking.bookingRef}/>}</> : <p>{booking.bookingStatus === 'CONFIRMED' || booking.bookingStatus === 'CHECKED_IN' || booking.bookingStatus === 'CHECKED_OUT' ? 'This booking is paid and confirmed.' : 'This booking is no longer open for payment.'}</p>}
        <h3>Payment history</h3>
        {!payments.ok ? <p role="alert" className="workflow-message">{payments.message}</p> : payments.data.length === 0 ? <p className="workflow-message">No payment attempts yet.</p> :
          <div className="quick-list">{payments.data.map(payment => <div className="quick-link" key={payment.paymentRef}><span className="quick-icon"><CircleDollarSign size={17}/></span><span><strong>{payment.paymentRef} · {amount(payment.amount)}</strong><small>{label(payment.paymentMethod)} · {dateTime(payment.createdAt)}</small></span><StatusPill value={payment.paymentStatus}/>
            {held && (payment.paymentStatus === 'INITIATED' || payment.paymentStatus === 'PENDING') && <ActionForm action={confirmPayment.bind(null, booking.bookingRef, payment.paymentRef)} submitLabel="Confirm payment" pendingLabel="Confirming…" className="inline-form"/>}
          </div>)}</div>}
      </section>
    </div></>
}

async function Profile({ account }: { account: Account }) {
  const result = await load<CustomerProfile>(account, '/api/customer/profile')
  if (!result.ok) return <><Heading slug="profile"/><Message alert title="Profile unavailable" detail={result.message}/></>
  const profile = result.data
  return <><Heading slug="profile"/><div className="lower-grid">
    <section className="panel stay-summary"><h2>Your details</h2><Details rows={[['Name', profile.name], ['Email', profile.email], ['Phone', profile.phone], ['Customer ID', profile.customerId]]}/></section>
    <section className="panel stay-summary"><h2>Update profile</h2><p>Your email is your sign-in and cannot be changed here.</p>
      <ActionForm action={updateProfile} submitLabel="Save profile"><Fields><TextField label="Full name" name="name" defaultValue={profile.name} required maxLength={100} autoComplete="name"/><TextField label="Phone" name="phone" defaultValue={profile.phone} required pattern="[0-9]{10}" inputMode="numeric" hint="Exactly 10 digits." autoComplete="tel"/></Fields></ActionForm>
    </section></div></>
}

export async function CustomerContent({ slug, id, account, query }: { slug: string; id?: string; account: Account; query: Query }) {
  if (slug === 'bookings' && id) return <BookingDetail account={account} bookingRef={id} query={query}/>
  if (slug === 'hotels') return <Hotels query={query}/>
  if (slug === 'bookings' || slug === 'payments') return <Bookings account={account} query={query} slug={slug}/>
  if (slug === 'profile') return <Profile account={account}/>
  if (slug === '') return <Overview account={account}/>
  notFound()
}
