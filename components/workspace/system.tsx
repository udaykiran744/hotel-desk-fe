import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, BedDouble, Building2, CalendarDays, CircleCheck, CircleOff, ShieldCheck, UserRound, UsersRound } from 'lucide-react'
import type { Account } from '@/lib/account'
import { load } from '@/lib/backend'
import { dateTime, isId, label } from '@/lib/format'
import { roles, workspaceHref } from '@/lib/navigation'
import type { Hotel, HotelStaff, HotelStatus, SystemDashboard } from '@/lib/types'
import { CardGrid, CardLink, Chips, Details, Message, PageHeading, SectionTitle, StatCard, StatusPill } from '@/components/blocks'
import { ActionForm } from '@/components/action-form'
import { Fields, TextField } from '@/components/form-fields'
import { createHotel, registerHotelAdmin, updateHotelStatus } from '@/app/workspace-actions'
import type { Query } from '@/app/[role]/[[...section]]/page'

const href = (path = '', params: Record<string, string | number | undefined> = {}) => workspaceHref('system-admin', path, params)
function Heading({ slug }: { slug: string }) {
  const item = roles['system-admin'].items.find(entry => entry.slug === slug)!
  return <PageHeading eyebrow={roles['system-admin'].short} title={item.label} description={item.description}/>
}

async function Dashboard({ account }: { account: Account }) {
  const result = await load<SystemDashboard>(account, '/api/system/dashboard')
  if (!result.ok) return <><Heading slug=""/><Message alert title="Dashboard unavailable" detail={result.message}/></>
  const d = result.data
  return <><Heading slug=""/><SectionTitle title="System overview" description="Select a card to open the matching records."/>
    <div className="stat-grid four">
      <StatCard href={href('hotels')} icon={Building2} label="Hotels" value={d.totalHotels} hint="All properties"/>
      <StatCard href={href('hotels', { status: 'ACTIVE' })} icon={CircleCheck} label="Active hotels" value={d.activeHotels} hint="Visible to guests"/>
      <StatCard href={href('hotels', { status: 'INACTIVE' })} icon={CircleOff} label="Inactive hotels" value={d.inactiveHotels} hint="Hidden from guests"/>
      <StatCard href={href('administrators')} icon={ShieldCheck} label="Hotel admins" value={d.totalHotelAdmins} hint="Assigned administrators"/>
      <StatCard icon={UsersRound} label="Customers" value={d.totalCustomers} hint="Registered guests"/>
      <StatCard icon={UserRound} label="Front desk staff" value={d.totalFrontDeskStaff} hint="Managed by hotel admins"/>
      <StatCard icon={BedDouble} label="Rooms" value={d.totalRooms} hint="Across all hotels"/>
      <StatCard icon={CalendarDays} label="Bookings" value={d.totalBookings} hint="All time"/>
    </div>
    <div className="panel info-note"><ShieldCheck size={16}/><p><strong>Customer, room, staff and booking records</strong> are managed per property by each hotel’s administrators.</p></div></>
}

async function Hotels({ account, query }: { account: Account; query: Query }) {
  const result = await load<Hotel[]>(account, '/api/system/hotels')
  const status = query.status === 'ACTIVE' || query.status === 'INACTIVE' ? query.status as HotelStatus : undefined
  const hotels = result.ok ? [...result.data].filter(hotel => !status || hotel.hotelStatus === status).sort((a, b) => a.hotelName.localeCompare(b.hotelName)) : []
  return <><Heading slug="hotels"/>
    <Chips items={[{ href: href('hotels'), label: 'All', active: !status }, { href: href('hotels', { status: 'ACTIVE' }), label: 'Active', active: status === 'ACTIVE' }, { href: href('hotels', { status: 'INACTIVE' }), label: 'Inactive', active: status === 'INACTIVE' }]}/>
    {!result.ok ? <Message alert title="Hotels could not be loaded" detail={result.message}/> : hotels.length === 0 ? <Message icon={Building2} title={status ? `No ${status.toLowerCase()} hotels` : 'No hotels yet'} detail="Create a hotel below to get started."/> :
      <CardGrid>{hotels.map(hotel => <CardLink key={hotel.hotelId} href={href(`hotels/${hotel.hotelId}`)} icon={Building2} title={hotel.hotelName} status={hotel.hotelStatus} lines={[hotel.location, hotel.description && <span className="line-clamp">{hotel.description}</span>]} cta="Manage hotel"/>)}</CardGrid>}
    <SectionTitle title="Create hotel" description="New hotels start active. Register an administrator next so they can add rooms."/>
    <section className="panel workflow-card"><ActionForm action={createHotel} submitLabel="Create hotel" pendingLabel="Creating…" confirm="Create this hotel?"><Fields>
      <TextField label="Hotel name" name="hotelName" required maxLength={150}/><TextField label="Location" name="location" required maxLength={150} placeholder="City"/>
      <TextField label="Address" name="address" required maxLength={500}/><TextField label="Description" name="description" maxLength={1000}/>
    </Fields></ActionForm></section></>
}

async function HotelDetail({ account, id, query }: { account: Account; id: string; query: Query }) {
  if (!isId(id)) notFound()
  const [result, admins] = await Promise.all([load<Hotel>(account, `/api/system/hotels/${id}`), load<HotelStaff[]>(account, `/api/system/hotels/${id}/admins`)])
  const back = { href: href('hotels'), label: 'All hotels' }
  if (!result.ok) { if (result.status === 404) notFound(); return <><PageHeading eyebrow="Hotel" title="Hotel unavailable" back={back}/><Message alert title="This hotel could not be loaded" detail={result.message}/></> }
  const hotel = result.data, active = hotel.hotelStatus === 'ACTIVE'
  return <><PageHeading eyebrow="Hotel" title={hotel.hotelName} description={hotel.location} back={back} aside={<StatusPill value={hotel.hotelStatus}/>}/>
    {query.created && <p className="workflow-message notice" role="status">Hotel created. Register its first administrator below.</p>}
    <div className="lower-grid">
      <section className="panel stay-summary"><h2>Details</h2><Details rows={[['Location', hotel.location], ['Address', hotel.address], ['Status', label(hotel.hotelStatus)], ['Created', dateTime(hotel.createdAt)], ['Hotel ID', hotel.hotelId]]}/>{hotel.description && <p>{hotel.description}</p>}
        {active && <Link className="hotel-card-link" href={`/hotels/${hotel.hotelId}`}>View public listing <ArrowRight size={15}/></Link>}
        <p className="workflow-message">{active ? 'Deactivating hides the hotel from guests and blocks new bookings.' : 'Activating makes the hotel visible to guests once it has active rooms.'}</p>
        <ActionForm action={updateHotelStatus.bind(null, hotel.hotelId, active ? 'INACTIVE' : 'ACTIVE')} submitLabel={active ? 'Deactivate hotel' : 'Activate hotel'} pendingLabel="Updating…" variant={active ? 'secondary' : 'primary'} confirm={`${active ? 'Deactivate' : 'Activate'} ${hotel.hotelName}?`}/>
      </section>
      <section className="panel workflow-card"><div className="panel-header"><div><h2>Administrators</h2><p>Hotel admins manage rooms, staff and bookings for this property.</p></div></div>
        {!admins.ok ? <p className="workflow-message" role="alert">{admins.message}</p> : admins.data.length === 0 ? <p className="workflow-message">No administrators assigned yet.</p> :
          <div className="quick-list">{admins.data.map(admin => <div className="quick-link" key={admin.assignmentId}><span className="quick-icon"><ShieldCheck size={17}/></span><span><strong>{admin.email}</strong><small>Assigned {dateTime(admin.assignedAt)}</small></span><StatusPill value={admin.status}/></div>)}</div>}
        <ActionForm action={registerHotelAdmin.bind(null, hotel.hotelId)} submitLabel="Register administrator" pendingLabel="Registering…" resetOnSuccess confirm="Create this hotel administrator account?"><Fields><TextField label="Email" name="email" type="email" required maxLength={254} autoComplete="off"/><TextField label="Temporary password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" hint="8–72 characters."/></Fields></ActionForm>
      </section></div></>
}

async function Administrators({ account }: { account: Account }) {
  const result = await load<HotelStaff[]>(account, '/api/system/admins')
  return <><Heading slug="administrators"/>
    {!result.ok ? <Message alert title="Administrators could not be loaded" detail={result.message}/> : result.data.length === 0 ? <Message icon={ShieldCheck} title="No hotel administrators" detail="Open a hotel to register its first administrator." action={{ href: href('hotels'), label: 'Go to hotels' }}/> :
      <CardGrid>{result.data.map(admin => <article className="hotel-card" key={admin.assignmentId}><div className="card-top"><div className="hotel-card-icon"><ShieldCheck size={21}/></div><StatusPill value={admin.status}/></div><div><h3 className="break">{admin.email}</h3><p className="hotel-description">{label(admin.role)} · user #{admin.userId}</p><p className="hotel-description">Assigned {dateTime(admin.assignedAt)}</p></div></article>)}</CardGrid>}
    <div className="panel info-note"><Building2 size={16}/><p>To add or review administrators for a specific property, <Link className="hotel-card-link inline" href={href('hotels')}>open the hotel</Link>.</p></div></>
}

export async function SystemContent({ slug, id, account, query }: { slug: string; id?: string; account: Account; query: Query }) {
  if (slug === 'hotels') return id ? <HotelDetail account={account} id={id} query={query}/> : <Hotels account={account} query={query}/>
  if (slug === 'administrators') return <Administrators account={account}/>
  if (slug === '') return <Dashboard account={account}/>
  notFound()
}
