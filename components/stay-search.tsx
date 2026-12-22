import { today } from '@/lib/format'
import type { Stay } from '@/services/hotels'

/** GET form so the stay lives in the URL: shareable, back-button friendly, and safe to re-run. */
export function StaySearch({ stay, maxGuests, action }: { stay: Partial<Stay>; maxGuests?: number; action?: string }) {
  const min = today()
  return <form method="get" action={action} className="stay-search"><label>Check-in<input name="checkInDate" type="date" min={min} required defaultValue={stay.checkInDate}/></label><label>Check-out<input name="checkOutDate" type="date" min={min} required defaultValue={stay.checkOutDate}/></label><label>Guests<input name="guestCount" type="number" min={1} max={maxGuests ?? 100} required defaultValue={stay.guestCount || 1}/></label><button className="stay-button" type="submit">Search rooms</button></form>
}
