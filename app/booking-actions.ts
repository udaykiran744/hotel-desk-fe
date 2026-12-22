'use server'
import { redirect, unstable_rethrow } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getAccount } from '@/lib/account'
import { getDraft, saveDraft, clearDraft } from '@/lib/booking-draft'
import { apiRequest, ApiError } from '@/lib/api-client'
import { getPrice, validDraft } from '@/services/hotels'
import type { Booking } from '@/lib/types'

export type BookingState = { error?: string; success?: string }

/** "Book now": keep the stay in an httpOnly cookie, then route through sign-in if needed. */
export async function prepareBooking(formData: FormData) {
  const draft = { hotelId: Number(formData.get('hotelId')), roomId: Number(formData.get('roomId')), checkInDate: formData.get('checkInDate'), checkOutDate: formData.get('checkOutDate'), guestCount: Number(formData.get('guestCount')) }
  if (!validDraft(draft)) redirect('/')
  await saveDraft(draft)
  const account = await getAccount()
  if (!account) redirect('/signin?next=/customer/review')
  redirect('/customer/review')
}

/** POST /api/bookings with CreateBookingRequest → BookingResponse (status HELD, 10-minute hold). */
export async function createBooking(_state: BookingState, _formData: FormData): Promise<BookingState> {
  const account = await getAccount(), draft = await getDraft()
  if (!account || account.role !== 'customer') return { error: 'Sign in with a customer account to book.' }
  if (!draft) return { error: 'Your selected stay has expired. Please search again.' }
  let bookingRef: string
  try {
    await getPrice(draft) // re-validates availability, capacity and hotel status right before booking
    const booking = await apiRequest<Booking>('/api/bookings', { method: 'POST', headers: { Authorization: account.authorization }, body: JSON.stringify(draft) })
    if (!booking || typeof booking.bookingRef !== 'string' || !booking.bookingRef || booking.bookingRef.length > 100) return { error: 'The booking response was unclear. Check My Bookings before trying again.' }
    bookingRef = booking.bookingRef
    await clearDraft()
    revalidatePath('/customer', 'layout')
  } catch (error) {
    unstable_rethrow(error)
    if (error instanceof ApiError && [400, 404, 409].includes(error.status)) return { error: error.details.message ?? 'This room or stay is no longer available. Please search again.' }
    return { error: 'We could not confirm the result. Check My Bookings before trying again to avoid a duplicate.' }
  }
  redirect(`/customer/bookings/${encodeURIComponent(bookingRef)}?created=1`)
}

export async function discardDraft() { await clearDraft(); redirect('/') }
