import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, BedDouble, Building2, CalendarCheck, DoorClosed, DoorOpen, Gauge, KeyRound, Layers, LogIn, LogOut, UserRound, UsersRound, Wrench } from 'lucide-react'
import type { Account, AssignedHotel } from '@/lib/account'
import { load } from '@/lib/backend'
import { amount, dateTime, isDate, isId, isRef, label, today } from '@/lib/format'
import { roles, workspaceHref, type RoleKey } from '@/lib/navigation'
import { bookingStatuses, roomStatuses, type Booking, type BookingStatus, type CursorPage, type Hotel, type HotelBooking, type HotelDashboard, type HotelStaff, type Room, type RoomStatus, type RoomType } from '@/lib/types'
import { CardGrid, CardLink, Chips, Details, Message, PageHeading, SectionTitle, StatCard, StatusPill } from '@/components/blocks'
import { ActionForm } from '@/components/action-form'
import { Fields, SelectField, TextField } from '@/components/form-fields'
import { createFrontDesk, createRoom, createRoomType, deleteRoomType, lookupBooking, stayAction, updateHotel, updateRoomStatus, updateRoomType, updateStaffStatus } from '@/app/workspace-actions'
import type { Query } from '@/app/[role]/[[...section]]/page'

type StaffRole = Extract<RoleKey, 'hotel-admin' | 'front-desk'>
type Ctx = { role: StaffRole; account: Account; hotel: AssignedHotel; query: Query; href: (path?: string, params?: Record<string, string | number | undefined>) => string }

function Heading({ ctx, slug }: { ctx: Ctx; slug: string }) {
  const item = roles[ctx.role].items.find(entry => entry.slug === slug)!
  return <PageHeading eyebrow={roles[ctx.role].short} title={item.label} description={item.description}/>
}

function PropertyBar({ ctx }: { ctx: Ctx }) {
  const { account, hotel } = ctx
  return <div className="panel property-bar"><span className="workspace-icon"><Building2 size={18}/></span><span>Property: <strong>{hotel.hotelName}</strong></span>
    {account.hotels.length > 1 && <form method="get" className="property-switch"><label htmlFor="hotel" className="sr-only">Switch property</label><select id="hotel" name="hotel" defaultValue={hotel.hotelId}>{account.hotels.map(item => <option key={item.hotelId} value={item.hotelId}>{item.hotelName}</option>)}</select><button type="submit" className="workflow-secondary">Switch</button></form>}</div>
}

/* ---------- dashboard ---------- */

async function Dashboard({ ctx }: { ctx: Ctx }) {
  const { role, account, hotel, href } = ctx
  const result = await load<HotelDashboard>(account, `/api/front-desk/hotels/${hotel.hotelId}/dashboard`)
  const admin = role === 'hotel-admin'
  return <><Heading ctx={ctx} slug=""/><PropertyBar ctx={ctx}/>
    {!result.ok ? <Message alert title="Dashboard unavailable" detail={result.message}/> : <>
      <SectionTitle title={`Today at ${hotel.hotelName}`} description="Select a card to see the records behind each number."/>
      <div className="stat-grid four">
        <StatCard href={href('arrivals')} icon={LogIn} label="Today’s arrivals" value={result.data.todayArrivals} hint="Confirmed check-ins due today"/>
        <StatCard href={href('departures')} icon={LogOut} label="Today’s departures" value={result.data.todayDepartures} hint="Check-outs due today"/>
        <StatCard href={admin ? href('bookings', { status: 'CHECKED_IN' }) : href('departures')} icon={DoorClosed} label="Occupied rooms" value={result.data.occupiedRooms} hint="Guests checked in"/>
        <StatCard href={admin ? href('bookings', { status: 'CONFIRMED' }) : href('arrivals')} icon={CalendarCheck} label="Reserved rooms" value={result.data.reservedRooms} hint="Held or confirmed for today"/>
        <StatCard href={admin ? href('rooms', { status: 'ACTIVE' }) : undefined} icon={DoorOpen} label="Available rooms" value={result.data.availableRooms} hint="Active and free today"/>
        <StatCard href={admin ? href('rooms', { status: 'ACTIVE' }) : undefined} icon={KeyRound} label="Active rooms" value={result.data.activeRooms} hint="Open for booking"/>
        <StatCard href={admin ? href('rooms') : undefined} icon={BedDouble} label="Total rooms" value={result.data.totalRooms} hint="All statuses"/>
        <StatCard href={admin ? href('bookings', { status: 'CHECKED_IN' }) : undefined} icon={Gauge} label="Occupancy" value={`${Math.round(result.data.occupancyRate * 10) / 10}%`} hint="Occupied ÷ active rooms"/>
      </div>
      {role === 'front-desk' && <><SectionTitle title="Find a guest" description="Jump straight to a booking."/><Lookup ctx={ctx}/></>}
    </>}</>
}

/* ---------- bookings ---------- */

function DeskBookingCards({ ctx, items }: { ctx: Ctx; items: (Booking | HotelBooking)[] }) {
  return <CardGrid>{items.map(booking => <CardLink key={booking.bookingRef} href={ctx.href(`bookings/${encodeURIComponent(booking.bookingRef)}`)} icon={UserRound} title={booking.guestName} status={booking.bookingStatus} lines={[`Room ${booking.roomNumber} · ${booking.guestCount} guest(s)`, `${booking.checkInDate} → ${booking.checkOutDate}`, `${booking.guestPhone} · ${amount(booking.totalAmount)}`, <span key="r" className="muted-label">{booking.bookingRef}</span>]} cta="Open booking"/>)}</CardGrid>
}

function Lookup({ ctx }: { ctx: Ctx }) {
  return <section className="panel workflow-card"><ActionForm action={lookupBooking.bind(null, ctx.role, ctx.hotel.hotelId)} submitLabel="Find booking" pendingLabel="Searching…"><Fields><TextField label="Booking reference" name="reference" required maxLength={100} placeholder="BK-XXXXXXXXXXXX" autoComplete="off"/></Fields></ActionForm></section>
}

async function TodayList({ ctx, kind }: { ctx: Ctx; kind: 'arrivals' | 'departures' }) {
  const result = await load<Booking[]>(ctx.account, `/api/front-desk/hotels/${ctx.hotel.hotelId}/${kind}`)
  return <><Heading ctx={ctx} slug={kind}/><PropertyBar ctx={ctx}/>
    {!result.ok ? <Message alert title={`Could not load ${kind}`} detail={result.message}/> : result.data.length === 0 ? <Message icon={kind === 'arrivals' ? LogIn : LogOut} title={`No ${kind} today`} detail={kind === 'arrivals' ? 'Confirmed bookings checking in today will appear here.' : 'Guests due to check out today will appear here.'}/> : <DeskBookingCards ctx={ctx} items={result.data}/>}</>
}

async function HotelBookings({ ctx }: { ctx: Ctx }) {
  const { query, href } = ctx
  const status = bookingStatuses.includes(query.status as BookingStatus) ? query.status as BookingStatus : undefined
  const from = isDate(query.checkInFrom) ? query.checkInFrom : undefined, to = isDate(query.checkInTo) ? query.checkInTo : undefined
  const cursor = isId(query.cursor) ? query.cursor : undefined
  const params = new URLSearchParams({ limit: '12' })
  if (status) params.set('status', status); if (from) params.set('checkInFrom', from); if (to) params.set('checkInTo', to); if (cursor) params.set('cursor', cursor)
  const result = await load<CursorPage<HotelBooking>>(ctx.account, `/api/admin/hotels/${ctx.hotel.hotelId}/bookings?${params}`)
  const filters = { status, checkInFrom: from, checkInTo: to }
  return <><Heading ctx={ctx} slug="bookings"/><PropertyBar ctx={ctx}/>
    <div className="lower-grid"><section className="panel workflow-card"><div className="panel-header"><div><h2>Filter bookings</h2><p>Narrow by status and check-in date.</p></div></div>
      <form method="get" className="workflow-form"><input type="hidden" name="hotel" value={ctx.hotel.hotelId}/><div className="workflow-fields">
        <SelectField label="Status" name="status" defaultValue={status ?? ''} placeholder="Any status" options={bookingStatuses.map(value => ({ value, label: label(value) }))}/>
        <TextField label="Check-in from" name="checkInFrom" type="date" defaultValue={from}/><TextField label="Check-in to" name="checkInTo" type="date" defaultValue={to}/>
      </div><div className="form-row"><button className="workflow-button" type="submit">Apply filters</button>{(status || from || to) && <Link className="hero-link" href={href('bookings')}>Clear</Link>}</div></form></section>
      <section><div className="panel-header"><div><h2>Find by reference</h2><p>Open any booking at this property.</p></div></div><Lookup ctx={ctx}/></section></div>
    <SectionTitle title="Reservations" description={status ? `Showing ${label(status).toLowerCase()} bookings.` : 'Most recent first.'}/>
    {!result.ok ? <Message alert title="Bookings could not be loaded" detail={result.message}/> : result.data.items.length === 0 ? <Message title="No bookings match" detail="Try a different status or date range."/> : <>
      <DeskBookingCards ctx={ctx} items={result.data.items}/>
      <nav className="section-title" aria-label="Booking pages">{cursor ? <Link className="hero-link" href={href('bookings', filters)}>Back to latest</Link> : <span/>}{result.data.nextCursor && <Link className="hero-link" href={href('bookings', { ...filters, cursor: result.data.nextCursor })}>Older bookings <ArrowRight size={15}/></Link>}</nav></>}</>
}

async function BookingDetail({ ctx, bookingRef }: { ctx: Ctx; bookingRef: string }) {
  if (!isRef(bookingRef)) notFound()
  const result = await load<Booking>(ctx.account, `/api/front-desk/bookings/${encodeURIComponent(bookingRef)}`)
  const back = ctx.role === 'hotel-admin' ? { href: ctx.href('bookings'), label: 'All bookings' } : { href: ctx.href('arrivals'), label: 'Today’s arrivals' }
  if (!result.ok) { if (result.status === 404) notFound(); return <><PageHeading eyebrow="Booking" title="Booking unavailable" back={back}/><Message alert title="This booking could not be loaded" detail={result.message}/></> }
  const booking = result.data, now = today()
  const canCheckIn = booking.bookingStatus === 'CONFIRMED' && booking.checkInDate <= now && booking.checkOutDate > now
  return <><PageHeading eyebrow="Guest booking" title={booking.guestName} description={`Reference ${booking.bookingRef}`} back={back} aside={<StatusPill value={booking.bookingStatus}/>}/>
    <div className="lower-grid">
      <section className="panel stay-summary"><h2>Stay</h2><Details rows={[['Room', booking.roomNumber], ['Check-in date', booking.checkInDate], ['Check-out date', booking.checkOutDate], ['Guests', booking.guestCount], ['Total', amount(booking.totalAmount)], ['Checked in at', dateTime(booking.actualCheckIn)], ['Checked out at', dateTime(booking.actualCheckOut)]]}/></section>
      <section className="panel stay-summary"><h2>Guest & actions</h2><Details rows={[['Guest', booking.guestName], ['Phone', <a key="p" href={`tel:${booking.guestPhone}`} className="hotel-card-link inline">{booking.guestPhone}</a>], ['Status', label(booking.bookingStatus)]]}/>
        {booking.bookingStatus === 'CONFIRMED' && (canCheckIn ? <ActionForm action={stayAction.bind(null, ctx.role, booking.bookingRef, 'check-in')} submitLabel="Check in guest" pendingLabel="Checking in…" confirm={`Check in ${booking.guestName} to room ${booking.roomNumber}?`}/> : <p className="workflow-message">Check-in opens on {booking.checkInDate} and closes before {booking.checkOutDate}.</p>)}
        {booking.bookingStatus === 'CHECKED_IN' && <ActionForm action={stayAction.bind(null, ctx.role, booking.bookingRef, 'check-out')} submitLabel="Check out guest" pendingLabel="Checking out…" confirm={`Check out ${booking.guestName} from room ${booking.roomNumber}?`}/>}
        {booking.bookingStatus === 'HELD' && <p className="workflow-message">Awaiting the guest’s payment. Unpaid holds expire automatically.</p>}
        {['CHECKED_OUT', 'CANCELLED', 'EXPIRED', 'FAILED'].includes(booking.bookingStatus) && <p className="workflow-message">No further front desk actions for this booking.</p>}
      </section></div></>
}

/* ---------- hotel admin: hotel profile ---------- */

async function HotelProfile({ ctx }: { ctx: Ctx }) {
  const result = await load<Hotel>(ctx.account, `/api/admin/hotels/${ctx.hotel.hotelId}`)
  if (!result.ok) return <><Heading ctx={ctx} slug="hotel"/><Message alert title="Hotel details unavailable" detail={result.message}/></>
  const hotel = result.data
  return <><Heading ctx={ctx} slug="hotel"/><PropertyBar ctx={ctx}/><div className="lower-grid">
    <section className="panel stay-summary"><h2>{hotel.hotelName}</h2><Details rows={[['Location', hotel.location], ['Address', hotel.address], ['Status', <StatusPill key="s" value={hotel.hotelStatus}/>], ['Created', dateTime(hotel.createdAt)]]}/>{hotel.description && <p>{hotel.description}</p>}
      {hotel.hotelStatus === 'ACTIVE' ? <Link className="hotel-card-link" href={`/hotels/${hotel.hotelId}`}>View public listing <ArrowRight size={15}/></Link> : <p className="workflow-message">Inactive hotels are hidden from guests. Only a system administrator can reactivate it.</p>}</section>
    <section className="panel workflow-card"><div className="panel-header"><div><h2>Edit details</h2><p>Changes appear on the public listing immediately.</p></div></div>
      <ActionForm action={updateHotel.bind(null, hotel.hotelId)} submitLabel="Save hotel details" confirm="Save these hotel details?"><Fields>
        <TextField label="Hotel name" name="hotelName" defaultValue={hotel.hotelName} required maxLength={150}/><TextField label="Location" name="location" defaultValue={hotel.location} required maxLength={150}/>
        <TextField label="Address" name="address" defaultValue={hotel.address} required maxLength={255}/><TextField label="Description" name="description" defaultValue={hotel.description ?? ''} maxLength={1000}/>
      </Fields></ActionForm></section></div></>
}

/* ---------- hotel admin: room types ---------- */

function RoomTypeFields({ type }: { type?: RoomType }) {
  return <Fields><TextField label="Type name" name="typeName" defaultValue={type?.typeName} required maxLength={100} placeholder="Deluxe King"/><TextField label="Capacity" name="capacity" type="number" min={1} step={1} defaultValue={type?.capacity} required/>
    <TextField label="Base price per night" name="basePrice" type="number" min={0} step="0.01" defaultValue={type?.basePrice} required/><TextField label="Description" name="description" defaultValue={type?.description ?? ''} maxLength={500}/></Fields>
}

async function RoomTypes({ ctx }: { ctx: Ctx }) {
  const [types, rooms] = await Promise.all([load<RoomType[]>(ctx.account, `/api/admin/hotels/${ctx.hotel.hotelId}/room-types`), load<Room[]>(ctx.account, `/api/admin/hotels/${ctx.hotel.hotelId}/rooms`)])
  const countFor = (id: number) => rooms.ok ? rooms.data.filter(room => room.roomTypeId === id).length : null
  return <><Heading ctx={ctx} slug="room-types"/><PropertyBar ctx={ctx}/>
    {ctx.query.deleted && <p className="workflow-message notice" role="status">Room type deleted.</p>}
    {!types.ok ? <Message alert title="Room types could not be loaded" detail={types.message}/> : types.data.length === 0 ? <Message icon={Layers} title="No room types yet" detail="Create your first room type below, then add rooms to it."/> :
      <CardGrid>{types.data.map(type => { const count = countFor(type.roomTypeId); return <CardLink key={type.roomTypeId} href={ctx.href(`room-types/${type.roomTypeId}`)} icon={Layers} title={type.typeName} lines={[type.description && <span className="line-clamp">{type.description}</span>, `Up to ${type.capacity} guest(s) · ${amount(type.basePrice)} / night`, count !== null && `${count} room${count === 1 ? '' : 's'}`]} cta="Manage type"/> })}</CardGrid>}
    <SectionTitle title="Create room type" description="Type names must be unique within this hotel."/>
    <section className="panel workflow-card"><ActionForm action={createRoomType.bind(null, ctx.hotel.hotelId)} submitLabel="Create room type" pendingLabel="Creating…"><RoomTypeFields/></ActionForm></section></>
}

async function RoomTypeDetail({ ctx, id }: { ctx: Ctx; id: string }) {
  if (!isId(id)) notFound()
  const typeId = Number(id), base = `/api/admin/hotels/${ctx.hotel.hotelId}`
  const [types, rooms] = await Promise.all([load<RoomType[]>(ctx.account, `${base}/room-types`), load<Room[]>(ctx.account, `${base}/rooms/room-types/${typeId}`)])
  const back = { href: ctx.href('room-types'), label: 'All room types' }
  if (!types.ok) return <><PageHeading eyebrow="Room type" title="Room type unavailable" back={back}/><Message alert title="Could not load room types" detail={types.message}/></>
  const type = types.data.find(item => item.roomTypeId === typeId)
  if (!type) notFound()
  return <><PageHeading eyebrow="Room type" title={type.typeName} description={`Up to ${type.capacity} guest(s) · ${amount(type.basePrice)} per night`} back={back}/>
    {ctx.query.created && <p className="workflow-message notice" role="status">Room type created. Add rooms to make it bookable.</p>}
    <SectionTitle title="Rooms of this type" description="Only active rooms can be booked by guests."/>
    {!rooms.ok ? <Message alert title="Rooms could not be loaded" detail={rooms.message}/> : rooms.data.length === 0 ? <Message icon={BedDouble} title="No rooms yet" detail="Add the first room of this type below."/> : <RoomCards ctx={ctx} rooms={rooms.data}/>}
    <div className="lower-grid section-gap">
      <section className="panel workflow-card"><div className="panel-header"><div><h2>Add a room</h2><p>Room numbers must be unique in this hotel.</p></div></div>
        <ActionForm action={createRoom.bind(null, ctx.hotel.hotelId)} submitLabel="Add room" pendingLabel="Adding…"><input type="hidden" name="roomTypeId" value={type.roomTypeId}/><Fields><TextField label="Room number" name="roomNumber" required maxLength={30} placeholder="101"/></Fields></ActionForm></section>
      <section className="panel workflow-card"><div className="panel-header"><div><h2>Edit room type</h2><p>Price changes apply to new bookings.</p></div></div>
        <ActionForm action={updateRoomType.bind(null, ctx.hotel.hotelId, type.roomTypeId)} submitLabel="Save room type"><RoomTypeFields type={type}/></ActionForm>
        {rooms.ok && rooms.data.length === 0 ? <ActionForm action={deleteRoomType.bind(null, ctx.hotel.hotelId, type.roomTypeId)} submitLabel="Delete room type" pendingLabel="Deleting…" variant="secondary" confirm={`Delete ${type.typeName}? This cannot be undone.`}/> : <p className="workflow-message">A room type with rooms cannot be deleted. Set its rooms to inactive instead.</p>}
      </section></div></>
}

/* ---------- hotel admin: rooms ---------- */

const roomIcon: Record<RoomStatus, typeof BedDouble> = { ACTIVE: BedDouble, MAINTENANCE: Wrench, INACTIVE: DoorClosed }
function RoomCards({ ctx, rooms }: { ctx: Ctx; rooms: Room[] }) {
  return <CardGrid>{[...rooms].sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })).map(room => <CardLink key={room.roomId} href={ctx.href(`rooms/${room.roomId}`)} icon={roomIcon[room.roomStatus] ?? BedDouble} title={`Room ${room.roomNumber}`} status={room.roomStatus} lines={[room.typeName]} cta="Manage room"/>)}</CardGrid>
}

async function Rooms({ ctx }: { ctx: Ctx }) {
  const base = `/api/admin/hotels/${ctx.hotel.hotelId}`
  const [rooms, types] = await Promise.all([load<Room[]>(ctx.account, `${base}/rooms`), load<RoomType[]>(ctx.account, `${base}/room-types`)])
  const status = roomStatuses.includes(ctx.query.status as RoomStatus) ? ctx.query.status as RoomStatus : undefined
  const typeId = isId(ctx.query.type) ? Number(ctx.query.type) : undefined
  const shown = rooms.ok ? rooms.data.filter(room => (!status || room.roomStatus === status) && (!typeId || room.roomTypeId === typeId)) : []
  return <><Heading ctx={ctx} slug="rooms"/><PropertyBar ctx={ctx}/>
    <Chips items={[{ href: ctx.href('rooms', { type: typeId }), label: 'All statuses', active: !status }, ...roomStatuses.map(value => ({ href: ctx.href('rooms', { status: value, type: typeId }), label: label(value), active: status === value }))]}/>
    {types.ok && types.data.length > 1 && <Chips items={[{ href: ctx.href('rooms', { status }), label: 'All types', active: !typeId }, ...types.data.map(type => ({ href: ctx.href('rooms', { status, type: type.roomTypeId }), label: type.typeName, active: typeId === type.roomTypeId }))]}/>}
    {!rooms.ok ? <Message alert title="Rooms could not be loaded" detail={rooms.message}/> : shown.length === 0 ? <Message icon={BedDouble} title={rooms.data.length ? 'No rooms match these filters' : 'No rooms yet'} detail={rooms.data.length ? 'Choose another status or type.' : 'Create a room type, then add rooms below.'}/> : <RoomCards ctx={ctx} rooms={shown}/>}
    <SectionTitle title="Add a room" description="Every room belongs to a room type."/>
    <section className="panel workflow-card">{!types.ok ? <p className="workflow-message" role="alert">{types.message}</p> : types.data.length === 0 ? <Message icon={Layers} title="Create a room type first" detail="Rooms need a room type for capacity and pricing." action={{ href: ctx.href('room-types'), label: 'Go to room types' }}/> :
      <ActionForm action={createRoom.bind(null, ctx.hotel.hotelId)} submitLabel="Add room" pendingLabel="Adding…"><Fields><SelectField label="Room type" name="roomTypeId" required defaultValue={typeId ? String(typeId) : ''} placeholder="Choose a room type" options={types.data.map(type => ({ value: String(type.roomTypeId), label: `${type.typeName} (up to ${type.capacity})` }))}/><TextField label="Room number" name="roomNumber" required maxLength={30} placeholder="101"/></Fields></ActionForm>}</section></>
}

async function RoomDetail({ ctx, id }: { ctx: Ctx; id: string }) {
  if (!isId(id)) notFound()
  const rooms = await load<Room[]>(ctx.account, `/api/admin/hotels/${ctx.hotel.hotelId}/rooms`)
  const back = { href: ctx.href('rooms'), label: 'All rooms' }
  if (!rooms.ok) return <><PageHeading eyebrow="Room" title="Room unavailable" back={back}/><Message alert title="Could not load rooms" detail={rooms.message}/></>
  const room = rooms.data.find(item => item.roomId === Number(id))
  if (!room) notFound()
  return <><PageHeading eyebrow="Room" title={`Room ${room.roomNumber}`} description={room.typeName} back={back} aside={<StatusPill value={room.roomStatus}/>}/>
    {ctx.query.created && <p className="workflow-message notice" role="status">Room created and active.</p>}
    <div className="lower-grid">
      <section className="panel stay-summary"><h2>Details</h2><Details rows={[['Room number', room.roomNumber], ['Room type', <Link key="t" className="hotel-card-link inline" href={ctx.href(`room-types/${room.roomTypeId}`)}>{room.typeName}</Link>], ['Status', label(room.roomStatus)], ['Room ID', room.roomId]]}/></section>
      <section className="panel workflow-card"><div className="panel-header"><div><h2>Change status</h2><p>Maintenance and inactive rooms are hidden from guest search and cannot be booked.</p></div></div>
        <ActionForm action={updateRoomStatus.bind(null, ctx.hotel.hotelId, room.roomId)} submitLabel="Update status" confirm="Change this room’s status?"><Fields><SelectField label="Room status" name="roomStatus" required defaultValue={room.roomStatus} options={roomStatuses.map(value => ({ value, label: label(value) }))}/></Fields></ActionForm></section></div></>
}

/* ---------- hotel admin: staff ---------- */

async function Staff({ ctx }: { ctx: Ctx }) {
  const result = await load<HotelStaff[]>(ctx.account, `/api/admin/hotels/${ctx.hotel.hotelId}/staff`)
  return <><Heading ctx={ctx} slug="staff"/><PropertyBar ctx={ctx}/>
    {!result.ok ? <Message alert title="Staff could not be loaded" detail={result.message}/> : result.data.length === 0 ? <Message icon={UsersRound} title="No staff yet" detail="Create a front desk account below."/> :
      <CardGrid>{result.data.map(staff => <article className="hotel-card" key={staff.assignmentId}><div className="card-top"><div className="hotel-card-icon"><UserRound size={21}/></div><StatusPill value={staff.status}/></div><div><h3 className="break">{staff.email}</h3><p className="hotel-description">{label(staff.role)} · assigned {dateTime(staff.assignedAt).slice(0, 10)}</p>
        {staff.role === 'FRONT_DESK' ? <ActionForm action={updateStaffStatus.bind(null, ctx.hotel.hotelId, staff.userId, staff.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')} submitLabel={staff.status === 'ACTIVE' ? 'Deactivate account' : 'Activate account'} pendingLabel="Updating…" variant="secondary" className="inline-form" confirm={staff.status === 'ACTIVE' ? `Deactivate ${staff.email}? They will no longer be able to sign in.` : `Reactivate ${staff.email}?`}/> : staff.userId === ctx.account.userId ? <p className="muted-label">THIS IS YOU</p> : null}</div></article>)}</CardGrid>}
    <SectionTitle title="Create front desk account" description="The new account is assigned to this property."/>
    <section className="panel workflow-card"><ActionForm action={createFrontDesk.bind(null, ctx.hotel.hotelId)} submitLabel="Create account" pendingLabel="Creating…" resetOnSuccess confirm="Create this front desk account?"><Fields><TextField label="Email" name="email" type="email" required maxLength={254} autoComplete="off"/><TextField label="Temporary password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" hint="8–72 characters."/></Fields></ActionForm></section></>
}

export async function PropertyContent({ role, slug, id, account, hotel, query }: { role: StaffRole; slug: string; id?: string; account: Account; hotel?: AssignedHotel; query: Query }) {
  if (!hotel) return <><PageHeading eyebrow={roles[role].short} title="No assigned property" description="Your account is not assigned to a hotel."/><Message icon={Building2} title="No assigned property" detail="Ask your administrator to assign you to a hotel. If you were assigned, the backend’s /api/me response must include your hotel assignments."/></>
  const ctx: Ctx = { role, account, hotel, query, href: (path = '', params = {}) => workspaceHref(role, path, params, hotel.hotelId) }
  if (slug === 'bookings' && id) return <BookingDetail ctx={ctx} bookingRef={id}/>
  if (slug === '') return <Dashboard ctx={ctx}/>
  if (slug === 'arrivals' || slug === 'departures') return <TodayList ctx={ctx} kind={slug}/>
  if (role === 'front-desk' && slug === 'lookup') return <><Heading ctx={ctx} slug="lookup"/><PropertyBar ctx={ctx}/><Lookup ctx={ctx}/></>
  if (role === 'hotel-admin') {
    if (slug === 'hotel') return <HotelProfile ctx={ctx}/>
    if (slug === 'room-types') return id ? <RoomTypeDetail ctx={ctx} id={id}/> : <RoomTypes ctx={ctx}/>
    if (slug === 'rooms') return id ? <RoomDetail ctx={ctx} id={id}/> : <Rooms ctx={ctx}/>
    if (slug === 'staff') return <Staff ctx={ctx}/>
    if (slug === 'bookings') return <HotelBookings ctx={ctx}/>
  }
  notFound()
}
