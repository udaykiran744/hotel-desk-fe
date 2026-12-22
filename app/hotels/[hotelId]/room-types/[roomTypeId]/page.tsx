import Link from 'next/link'
import { ArrowLeft, BedDouble } from 'lucide-react'
import { notFound } from 'next/navigation'
import { GuestShell } from '@/components/guest-workspace'
import { CardGrid, CardLink, Message, SectionTitle } from '@/components/blocks'
import { StaySearch } from '@/components/stay-search'
import { amount, isId } from '@/lib/format'
import { getHotelRoomTypes, parseStay, searchRooms, stayQuery, type AvailableRoom } from '@/services/hotels'

export default async function RoomTypePage({ params, searchParams }: { params: Promise<{ hotelId: string; roomTypeId: string }>; searchParams: Promise<{ checkInDate?: string; checkOutDate?: string; guestCount?: string }> }) {
  const { hotelId, roomTypeId } = await params
  if (!isId(hotelId) || !isId(roomTypeId)) notFound()
  const types = await getHotelRoomTypes(Number(hotelId))
  if (types.status === 'error') return <GuestShell><Message alert title="Rooms unavailable" detail="Please try again later." action={{ href: `/hotels/${hotelId}`, label: 'Back to hotel' }}/></GuestShell>
  const type = types.roomTypes.find(item => item.roomTypeId === Number(roomTypeId))
  if (!type) notFound()
  const query = await searchParams
  const searched = Boolean(query.checkInDate || query.checkOutDate || query.guestCount), stay = parseStay(query)
  let rooms: AvailableRoom[] = [], error = searched && !stay ? 'Choose a check-in date, a later check-out date and a guest count.' : ''
  if (stay && stay.guestCount > type.capacity) error = `${type.typeName} rooms sleep up to ${type.capacity} guests. Choose fewer guests or another room type.`
  else if (stay) { try { rooms = (await searchRooms(Number(hotelId), stay)).filter(room => room.roomTypeId === type.roomTypeId) } catch { error = 'We could not search these dates. Check-in cannot be in the past.' } }
  const backQs = stay ? `?${stayQuery(stay)}` : ''
  return <GuestShell crumb={type.typeName}><Link className="back-link" href={`/hotels/${hotelId}${backQs}`}><ArrowLeft size={16}/> Back to hotel</Link><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> FIND YOUR STAY</div><h1>{type.typeName}</h1><p>{type.description || `Space for up to ${type.capacity} guests.`} · from {amount(type.basePrice)} per night</p></div></div>
    <section className="panel search-panel"><h2>Check availability</h2><p className="workflow-message">Choose your dates and number of guests to see available rooms.</p><StaySearch stay={stay ?? { checkInDate: query.checkInDate, checkOutDate: query.checkOutDate, guestCount: Number(query.guestCount) || 1 }} maxGuests={type.capacity}/>{error && <p role="alert" className="workflow-message">{error}</p>}</section>
    {stay && !error && <section><SectionTitle title="Available rooms" description={`${stay.checkInDate} → ${stay.checkOutDate} · ${stay.guestCount} guest(s)`}/>{rooms.length ? <CardGrid>{rooms.map(room => <CardLink key={room.roomId} href={`/hotels/${hotelId}/rooms/${room.roomId}?${stayQuery(stay)}`} icon={BedDouble} title={`Room ${room.roomNumber}`} lines={[`${room.typeName} · up to ${room.capacity} guests`, `${amount(room.basePrice)} per night`]} cta="View price"/>)}</CardGrid> : <Message icon={BedDouble} title="No rooms available" detail="Try different dates or a different room type." action={{ href: `/hotels/${hotelId}${backQs}`, label: 'See other room types' }}/>}</section>}
  </GuestShell>
}
