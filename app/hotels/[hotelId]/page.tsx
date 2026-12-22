import Link from 'next/link'
import { ArrowLeft, BedDouble, Layers, MapPin } from 'lucide-react'
import { notFound } from 'next/navigation'
import { GuestShell } from '@/components/guest-workspace'
import { CardGrid, CardLink, Message, SectionTitle } from '@/components/blocks'
import { StaySearch } from '@/components/stay-search'
import { amount, isId } from '@/lib/format'
import { getHotelById, getHotelRoomTypes, parseStay, searchRooms, stayQuery, type AvailableRoom } from '@/services/hotels'

type Search = { checkInDate?: string; checkOutDate?: string; guestCount?: string }
export default async function HotelDetails({ params, searchParams }: { params: Promise<{ hotelId: string }>; searchParams: Promise<Search> }) {
  const { hotelId } = await params
  if (!isId(hotelId)) notFound()
  const id = Number(hotelId), query = await searchParams
  const [result, types] = await Promise.all([getHotelById(id), getHotelRoomTypes(id)])
  if (result.status === 'error') return <GuestShell><Message alert title="Hotel details unavailable" detail="We could not load this hotel. Please try again later." action={{ href: '/', label: 'Back to hotels' }}/></GuestShell>
  const hotel = result.hotel
  if (!hotel) notFound()
  const searched = Boolean(query.checkInDate || query.checkOutDate || query.guestCount), stay = parseStay(query)
  let rooms: AvailableRoom[] = [], error = searched && !stay ? 'Choose a check-in date, a later check-out date and at least one guest.' : ''
  if (stay) { try { rooms = await searchRooms(id, stay) } catch { error = 'We could not search these dates. Check-in cannot be in the past.' } }
  const stayQs = stay ? `?${stayQuery(stay)}` : ''
  return <GuestShell crumb={hotel.hotelName}><Link href="/#hotels" className="back-link"><ArrowLeft size={16}/> All hotels</Link>
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> EXPLORE STAYWISE</div><h1>{hotel.hotelName}</h1>{(hotel.location || hotel.address) && <p className="hotel-location"><MapPin size={16}/>{[hotel.location, hotel.address].filter(Boolean).join(' · ')}</p>}</div></div>
    {hotel.description && <section className="panel"><div className="panel-header"><div><h2>About this stay</h2><p>{hotel.description}</p></div></div></section>}
    <section className="panel search-panel section-gap"><h2>Check availability</h2><p className="workflow-message">Search every room type at once, or pick a room type below.</p><StaySearch stay={stay ?? { checkInDate: query.checkInDate, checkOutDate: query.checkOutDate, guestCount: Number(query.guestCount) || 1 }}/>{error && <p role="alert" className="workflow-message">{error}</p>}</section>
    {stay && !error && <section><SectionTitle title="Available rooms" description={`${stay.checkInDate} → ${stay.checkOutDate} · ${stay.guestCount} guest(s)`}/>
      {rooms.length ? <CardGrid>{rooms.map(room => <CardLink key={room.roomId} href={`/hotels/${id}/rooms/${room.roomId}?${stayQuery(stay)}`} icon={BedDouble} title={`Room ${room.roomNumber}`} lines={[`${room.typeName} · up to ${room.capacity} guests`, `${amount(room.basePrice)} per night`]} cta="View price"/>)}</CardGrid> : <Message icon={BedDouble} title="No rooms available" detail="Try different dates or fewer guests."/>}</section>}
    <section aria-labelledby="room-types-heading"><SectionTitle id="room-types-heading" title="Room types" description="Choose a room type to see its rooms."/>
      {types.status === 'error' ? <Message alert title="Room types are unavailable" detail="Please try again later."/> : types.roomTypes.length === 0 ? <Message title="No room types available" detail="Check back later for this hotel’s rooms."/> :
        <CardGrid>{types.roomTypes.map(type => <CardLink key={type.roomTypeId} href={`/hotels/${id}/room-types/${type.roomTypeId}${stayQs}`} icon={Layers} title={type.typeName} lines={[type.description && <span className="line-clamp">{type.description}</span>, `Up to ${type.capacity} guests · from ${amount(type.basePrice)} per night`]} cta={stay ? 'See available rooms' : 'Check rooms'}/>)}</CardGrid>}
    </section></GuestShell>
}
