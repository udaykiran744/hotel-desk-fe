import type { RoleKey } from './navigation'

export type AssignedHotel = { hotelId: number; hotelName: string }
export type AccountData = { userId: number; email: string; role: RoleKey; hotels: AssignedHotel[] }

const roleMap: Record<string, RoleKey> = {
  CUSTOMER: 'customer', SYSTEM_ADMIN: 'system-admin', HOTEL_ADMIN: 'hotel-admin', FRONT_DESK: 'front-desk',
}

export function parseAccount(value: unknown): AccountData | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const data = value as Record<string, unknown>
  const role = typeof data.role === 'string' && Object.hasOwn(roleMap, data.role) ? roleMap[data.role] : undefined
  const statuses = [data.accountStatus, data.status].filter(status => status !== undefined)
  if (!role || statuses.length === 0 || statuses.some(status => status !== 'ACTIVE') || !Number.isSafeInteger(data.userId) || Number(data.userId) <= 0 || typeof data.email !== 'string' || !data.email.trim()) return null

  // CurrentUserResponse.hotels; staff without assignments get an empty list and a clear UI message.
  const entries = data.hotels === undefined || data.hotels === null ? [] : data.hotels
  if (!Array.isArray(entries)) return null
  const hotels: AssignedHotel[] = []
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
    const hotel = entry as Record<string, unknown>
    if (!Number.isSafeInteger(hotel.hotelId) || Number(hotel.hotelId) <= 0 || typeof hotel.hotelName !== 'string' || !hotel.hotelName.trim()) return null
    if (hotels.some(item => item.hotelId === hotel.hotelId)) return null
    hotels.push({ hotelId: Number(hotel.hotelId), hotelName: hotel.hotelName })
  }
  return { userId: Number(data.userId), email: data.email, role, hotels }
}
