'use server'

import { redirect, unstable_rethrow } from 'next/navigation'
import { revalidatePath, updateTag } from 'next/cache'
import { ApiError, tags } from '@/lib/api-client'
import { getAccount, type Account } from '@/lib/account'
import { describeError, load, send } from '@/lib/backend'
import { isRef, label } from '@/lib/format'
import { workspaceHref, type RoleKey } from '@/lib/navigation'
import type { ActionState } from '@/lib/action-state'
import { roomStatuses, paymentMethods, type Booking, type Hotel, type HotelStaff, type Payment, type Room, type RoomType } from '@/lib/types'

/* ---------- guards & helpers ---------- */

async function requireRole(...allowed: RoleKey[]): Promise<Account> {
  const account = await getAccount()
  if (!account) redirect('/signin')
  if (!allowed.includes(account.role)) throw new Error('forbidden')
  return account
}
/** The backend re-checks assignment, but we refuse early so we never send another hotel's id. */
function assigned(account: Account, hotelId: number) {
  if (!Number.isSafeInteger(hotelId) || !account.hotels.some(hotel => hotel.hotelId === hotelId)) throw new Error('forbidden')
}
function failure(error: unknown, fallback?: string): ActionState {
  unstable_rethrow(error) // let redirect()/notFound() propagate
  if (error instanceof Error && error.message === 'forbidden') return { error: 'Your account is not allowed to do this for the selected property.' }
  if (error instanceof ApiError) {
    const { message, fieldErrors } = error.details
    if (fieldErrors) return { error: 'Please correct the highlighted details.', fieldErrors }
    return { error: message ?? describeError(error, fallback).message }
  }
  return { error: fallback ?? 'The hotel backend could not complete this request. Please try again.' }
}
type Rule = { required?: boolean; max?: number; min?: number; pattern?: RegExp; message?: string }
function text(form: FormData, name: string, title: string, rule: Rule, errors: Record<string, string>) {
  const raw = form.get(name)
  const value = typeof raw === 'string' ? (name === 'password' ? raw : raw.trim()) : ''
  if (!value) { if (rule.required) errors[name] = `${title} is required.`; return value }
  if (rule.max && value.length > rule.max) errors[name] = `${title} must be at most ${rule.max} characters.`
  else if (rule.min && value.length < rule.min) errors[name] = `${title} must be at least ${rule.min} characters.`
  else if (rule.pattern && !rule.pattern.test(value)) errors[name] = rule.message ?? `Enter a valid ${title.toLowerCase()}.`
  return value
}
function number(form: FormData, name: string, title: string, { min = 0, integer = true }: { min?: number; integer?: boolean }, errors: Record<string, string>) {
  const raw = form.get(name), value = typeof raw === 'string' && raw.trim() ? Number(raw) : NaN
  if (!Number.isFinite(value) || (integer && !Number.isSafeInteger(value)) || value < min) errors[name] = `${title} must be ${integer ? 'a whole number' : 'a number'} of at least ${min}.`
  return value
}
function choice<T extends string>(form: FormData, name: string, title: string, options: readonly T[], errors: Record<string, string>): T {
  const value = form.get(name)
  if (typeof value !== 'string' || !options.includes(value as T)) errors[name] = `Choose a valid ${title.toLowerCase()}.`
  return value as T
}
const invalid = (errors: Record<string, string>): ActionState | null => Object.keys(errors).length ? { error: 'Please correct the highlighted details.', fieldErrors: errors } : null
const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Workspace pages read cookies so they always render fresh; this clears the client router cache. */
function refreshWorkspace(role: RoleKey) { revalidatePath(`/${role}`, 'layout') }
/** Public catalogue (cached + tagged) must reflect admin changes immediately. */
function refreshCatalog(hotelId?: number) { updateTag(tags.catalog); if (hotelId) updateTag(tags.hotel(hotelId)); revalidatePath('/hotels', 'layout'); revalidatePath('/') }

/* ---------- customer ---------- */

export async function cancelBooking(bookingRef: string, _state: ActionState, _form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('customer')
    if (!isRef(bookingRef)) return { error: 'Invalid booking reference.' }
    const booking = await send<Booking>(account, `/api/bookings/${encodeURIComponent(bookingRef)}/cancel`, 'POST')
    refreshWorkspace('customer')
    return { success: `Booking ${booking.bookingRef} is now ${label(booking.bookingStatus).toLowerCase()}.` }
  } catch (error) { return failure(error, 'This booking could not be cancelled.') }
}

export async function initiatePayment(bookingRef: string, _state: ActionState, form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('customer'), errors: Record<string, string> = {}
    const paymentMethod = choice(form, 'paymentMethod', 'Payment method', paymentMethods, errors)
    if (!isRef(bookingRef)) errors.bookingRef = 'Invalid booking reference.'
    const bad = invalid(errors); if (bad) return bad
    const payment = await send<Payment>(account, '/api/payments/initiate', 'POST', { bookingRef, paymentMethod })
    refreshWorkspace('customer')
    return { success: `Payment ${payment.paymentRef} created (${label(payment.paymentStatus).toLowerCase()}). Confirm it below to secure your booking.` }
  } catch (error) { return failure(error, 'A payment could not be started for this booking.') }
}

export async function confirmPayment(bookingRef: string, paymentRef: string, _state: ActionState, _form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('customer')
    if (!isRef(paymentRef) || !isRef(bookingRef)) return { error: 'Invalid payment reference.' }
    await send<Payment>(account, `/api/payments/${encodeURIComponent(paymentRef)}/confirm`, 'POST')
    refreshWorkspace('customer')
  } catch (error) { return failure(error, 'This payment could not be confirmed.') }
  redirect(`/customer/bookings/${encodeURIComponent(bookingRef)}?paid=1`)
}

export async function updateProfile(_state: ActionState, form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('customer'), errors: Record<string, string> = {}
    const name = text(form, 'name', 'Name', { required: true, max: 100 }, errors)
    const phone = text(form, 'phone', 'Phone', { required: true, pattern: /^[0-9]{10}$/, message: 'Phone number must contain exactly 10 digits.' }, errors)
    const bad = invalid(errors); if (bad) return bad
    await send(account, '/api/customer/profile', 'PATCH', { name, phone })
    refreshWorkspace('customer')
    return { success: 'Your profile has been updated.' }
  } catch (error) { return failure(error) }
}

/* ---------- hotel admin & front desk ---------- */

export async function lookupBooking(role: 'hotel-admin' | 'front-desk', hotelId: number | undefined, _state: ActionState, form: FormData): Promise<ActionState> {
  const reference = String(form.get('reference') ?? '').trim().toUpperCase()
  try {
    const account = await requireRole(role)
    if (!isRef(reference)) return { fieldErrors: { reference: 'Enter a booking reference such as BK-1A2B3C4D5E6F.' } }
    const found = await load<Booking>(account, `/api/front-desk/bookings/${encodeURIComponent(reference)}`)
    if (!found.ok) return { error: found.status === 404 || found.status === 403 ? 'No booking with this reference exists at your property.' : found.message }
  } catch (error) { return failure(error, 'The booking could not be found or is not assigned to your hotel.') }
  redirect(workspaceHref(role, `bookings/${encodeURIComponent(reference)}`, {}, hotelId))
}

export async function stayAction(role: 'hotel-admin' | 'front-desk', bookingRef: string, kind: 'check-in' | 'check-out', _state: ActionState, _form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole(role)
    if (!isRef(bookingRef)) return { error: 'Invalid booking reference.' }
    const booking = await send<Booking>(account, `/api/front-desk/bookings/${encodeURIComponent(bookingRef)}/${kind}`, 'POST')
    refreshWorkspace(role)
    return { success: `${booking.guestName} is now ${label(booking.bookingStatus).toLowerCase()} (room ${booking.roomNumber}).` }
  } catch (error) { return failure(error) }
}

export async function updateHotel(hotelId: number, _state: ActionState, form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('hotel-admin'); assigned(account, hotelId)
    const errors: Record<string, string> = {}
    const body = {
      hotelName: text(form, 'hotelName', 'Hotel name', { required: true, max: 150 }, errors),
      location: text(form, 'location', 'Location', { required: true, max: 150 }, errors),
      address: text(form, 'address', 'Address', { required: true, max: 255 }, errors),
      description: text(form, 'description', 'Description', { max: 1000 }, errors) || null,
    }
    const bad = invalid(errors); if (bad) return bad
    await send<Hotel>(account, `/api/admin/hotels/${hotelId}`, 'PUT', body)
    refreshWorkspace('hotel-admin'); refreshCatalog(hotelId)
    return { success: 'Hotel details saved.' }
  } catch (error) { return failure(error) }
}

function roomTypeBody(form: FormData, errors: Record<string, string>) {
  return {
    typeName: text(form, 'typeName', 'Type name', { required: true, max: 100 }, errors),
    description: text(form, 'description', 'Description', { max: 500 }, errors) || null,
    capacity: number(form, 'capacity', 'Capacity', { min: 1 }, errors),
    basePrice: number(form, 'basePrice', 'Base price', { min: 0, integer: false }, errors),
  }
}

export async function createRoomType(hotelId: number, _state: ActionState, form: FormData): Promise<ActionState> {
  let created: RoomType
  try {
    const account = await requireRole('hotel-admin'); assigned(account, hotelId)
    const errors: Record<string, string> = {}, body = roomTypeBody(form, errors)
    const bad = invalid(errors); if (bad) return bad
    created = await send<RoomType>(account, `/api/admin/hotels/${hotelId}/room-types`, 'POST', body)
    refreshWorkspace('hotel-admin'); refreshCatalog(hotelId)
  } catch (error) { return failure(error) }
  redirect(workspaceHref('hotel-admin', `room-types/${created.roomTypeId}`, { created: 1 }, hotelId))
}

export async function updateRoomType(hotelId: number, roomTypeId: number, _state: ActionState, form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('hotel-admin'); assigned(account, hotelId)
    const errors: Record<string, string> = {}, body = roomTypeBody(form, errors)
    const bad = invalid(errors); if (bad) return bad
    await send<RoomType>(account, `/api/admin/hotels/${hotelId}/room-types/${roomTypeId}`, 'PUT', body)
    refreshWorkspace('hotel-admin'); refreshCatalog(hotelId)
    return { success: 'Room type saved.' }
  } catch (error) { return failure(error) }
}

export async function deleteRoomType(hotelId: number, roomTypeId: number, _state: ActionState, _form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('hotel-admin'); assigned(account, hotelId)
    await send(account, `/api/admin/hotels/${hotelId}/room-types/${roomTypeId}`, 'DELETE')
    refreshWorkspace('hotel-admin'); refreshCatalog(hotelId)
  } catch (error) { return failure(error) }
  redirect(workspaceHref('hotel-admin', 'room-types', { deleted: 1 }, hotelId))
}

export async function createRoom(hotelId: number, _state: ActionState, form: FormData): Promise<ActionState> {
  let created: Room
  try {
    const account = await requireRole('hotel-admin'); assigned(account, hotelId)
    const errors: Record<string, string> = {}
    const body = { roomTypeId: number(form, 'roomTypeId', 'Room type', { min: 1 }, errors), roomNumber: text(form, 'roomNumber', 'Room number', { required: true, max: 30 }, errors) }
    const bad = invalid(errors); if (bad) return bad
    created = await send<Room>(account, `/api/admin/hotels/${hotelId}/rooms`, 'POST', body)
    refreshWorkspace('hotel-admin'); refreshCatalog(hotelId)
  } catch (error) { return failure(error) }
  redirect(workspaceHref('hotel-admin', `rooms/${created.roomId}`, { created: 1 }, hotelId))
}

export async function updateRoomStatus(hotelId: number, roomId: number, _state: ActionState, form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('hotel-admin'); assigned(account, hotelId)
    const errors: Record<string, string> = {}, roomStatus = choice(form, 'roomStatus', 'Room status', roomStatuses, errors)
    const bad = invalid(errors); if (bad) return bad
    const room = await send<Room>(account, `/api/admin/hotels/${hotelId}/rooms/${roomId}/status`, 'PATCH', { roomStatus })
    refreshWorkspace('hotel-admin'); refreshCatalog(hotelId)
    return { success: `Room ${room.roomNumber} is now ${label(room.roomStatus).toLowerCase()}.` }
  } catch (error) { return failure(error) }
}

export async function createFrontDesk(hotelId: number, _state: ActionState, form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('hotel-admin'); assigned(account, hotelId)
    const errors: Record<string, string> = {}
    const body = { email: text(form, 'email', 'Email', { required: true, max: 254, pattern: email }, errors), password: text(form, 'password', 'Password', { required: true, min: 8, max: 72 }, errors) }
    const bad = invalid(errors); if (bad) return bad
    const staff = await send<{ email: string }>(account, `/api/admin/hotels/${hotelId}/staff`, 'POST', body)
    refreshWorkspace('hotel-admin')
    return { success: `Front desk account ${staff.email} created. Share the password securely.` }
  } catch (error) { return failure(error) }
}

export async function updateStaffStatus(hotelId: number, userId: number, status: 'ACTIVE' | 'INACTIVE', _state: ActionState, _form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('hotel-admin'); assigned(account, hotelId)
    if (!['ACTIVE', 'INACTIVE'].includes(status) || !Number.isSafeInteger(userId)) return { error: 'Invalid status.' }
    const staff = await send<HotelStaff>(account, `/api/admin/hotels/${hotelId}/staff/${userId}`, 'PATCH', { status })
    refreshWorkspace('hotel-admin')
    return { success: `${staff.email} is now ${label(staff.status).toLowerCase()}.` }
  } catch (error) { return failure(error) }
}

/* ---------- system admin ---------- */

export async function createHotel(_state: ActionState, form: FormData): Promise<ActionState> {
  let created: Hotel
  try {
    const account = await requireRole('system-admin'), errors: Record<string, string> = {}
    const body = {
      hotelName: text(form, 'hotelName', 'Hotel name', { required: true, max: 150 }, errors),
      location: text(form, 'location', 'Location', { required: true, max: 150 }, errors),
      address: text(form, 'address', 'Address', { required: true, max: 500 }, errors),
      description: text(form, 'description', 'Description', { max: 1000 }, errors) || null,
    }
    const bad = invalid(errors); if (bad) return bad
    created = await send<Hotel>(account, '/api/system/hotels', 'POST', body)
    refreshWorkspace('system-admin')
  } catch (error) { return failure(error) }
  redirect(workspaceHref('system-admin', `hotels/${created.hotelId}`, { created: 1 }))
}

export async function updateHotelStatus(hotelId: number, status: 'ACTIVE' | 'INACTIVE', _state: ActionState, _form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('system-admin')
    if (!['ACTIVE', 'INACTIVE'].includes(status)) return { error: 'Invalid status.' }
    const hotel = await send<Hotel>(account, `/api/system/hotels/${hotelId}/status?status=${status}`, 'PATCH')
    refreshWorkspace('system-admin'); refreshCatalog(hotelId)
    return { success: `${hotel.hotelName} is now ${label(hotel.hotelStatus).toLowerCase()}.` }
  } catch (error) { return failure(error) }
}

export async function registerHotelAdmin(hotelId: number, _state: ActionState, form: FormData): Promise<ActionState> {
  try {
    const account = await requireRole('system-admin'), errors: Record<string, string> = {}
    const body = { email: text(form, 'email', 'Email', { required: true, max: 254, pattern: email }, errors), password: text(form, 'password', 'Password', { required: true, min: 8, max: 72 }, errors) }
    const bad = invalid(errors); if (bad) return bad
    await send<string>(account, `/api/system/hotels/${hotelId}/admins`, 'POST', body)
    refreshWorkspace('system-admin')
    return { success: `Hotel administrator ${body.email} registered.` }
  } catch (error) {  refreshWorkspace('system-admin')
    return failure(error)
  }
}
