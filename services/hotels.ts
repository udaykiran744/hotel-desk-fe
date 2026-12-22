import 'server-only'
import { apiRequest, tags } from '@/lib/api-client'
import { isDate } from '@/lib/format'
import type { AvailableRoom, BookingPrice, CatalogHotel, CatalogHotelPage, RoomType } from '@/lib/types'

export type { AvailableRoom, RoomType } from '@/lib/types'
export type Hotel = CatalogHotel
export type Stay = { checkInDate: string; checkOutDate: string; guestCount: number }
export type BookingDraft = Stay & { hotelId: number; roomId: number }
export type Price = BookingPrice
export type HotelListResult = { status: 'ready'; hotels: CatalogHotel[]; page: number; last: boolean; totalElements: number } | { status: 'unconfigured' | 'error' }
export type CatalogFilters = { search?: string; location?: string }

// Catalogue data is public and identical for every visitor, so it is cached for a minute and
// tagged; admin mutations call updateTag() so changes show up immediately.
const catalogCache = (...extra: string[]) => ({ revalidate: 60, tags: [tags.catalog, ...extra] })

export async function getAvailableHotels(page = 0, filters: CatalogFilters = {}, size = 12): Promise<HotelListResult> {
  if (!process.env.NEXT_PUBLIC_API_BASE_URL) return { status: 'unconfigured' }
  const query = new URLSearchParams({ page: String(page), size: String(size) })
  if (filters.search?.trim()) query.set('search', filters.search.trim().slice(0, 100))
  if (filters.location?.trim()) query.set('location', filters.location.trim().slice(0, 100))
  try {
    const data = await apiRequest<CatalogHotelPage>(`/api/hotels?${query}`, { cacheFor: catalogCache() })
    if (!data || !Array.isArray(data.hotels) || typeof data.last !== 'boolean') return { status: 'error' }
    return { status: 'ready', hotels: data.hotels, page: data.page, last: data.last, totalElements: data.totalElements }
  } catch { return { status: 'error' } }
}

/** The catalogue has no single-hotel endpoint, so walk the (cached) pages at the maximum size of 50. */
export async function getHotelById(hotelId: number): Promise<{ status: 'ready'; hotel: CatalogHotel | null } | { status: 'error' }> {
  for (let page = 0; page < 40; page++) {
    const result = await getAvailableHotels(page, {}, 50)
    if (result.status !== 'ready') return { status: 'error' }
    const hotel = result.hotels.find(item => item.hotelId === hotelId)
    if (hotel) return { status: 'ready', hotel }
    if (result.last) return { status: 'ready', hotel: null }
  }
  return { status: 'error' }
}

export async function getHotelRoomTypes(hotelId: number): Promise<{ status: 'ready'; roomTypes: RoomType[] } | { status: 'error' }> {
  try {
    const roomTypes = await apiRequest<RoomType[]>(`/api/hotels/${hotelId}/room-types`, { cacheFor: catalogCache(tags.hotel(hotelId)) })
    return Array.isArray(roomTypes) ? { status: 'ready', roomTypes } : { status: 'error' }
  } catch { return { status: 'error' } }
}

export function stayQuery(stay: Stay) { return new URLSearchParams({ checkInDate: stay.checkInDate, checkOutDate: stay.checkOutDate, guestCount: String(stay.guestCount) }).toString() }
export function parseStay(query: { checkInDate?: string; checkOutDate?: string; guestCount?: string }): Stay | null {
  const stay = { checkInDate: query.checkInDate ?? '', checkOutDate: query.checkOutDate ?? '', guestCount: Number(query.guestCount) }
  return isDate(stay.checkInDate) && isDate(stay.checkOutDate) && stay.checkOutDate > stay.checkInDate && Number.isSafeInteger(stay.guestCount) && stay.guestCount >= 1 && stay.guestCount <= 100 ? stay : null
}
// Availability and price change with every booking, so they are never cached.
export async function searchRooms(hotelId: number, stay: Stay) { return apiRequest<AvailableRoom[]>(`/api/hotels/${hotelId}/available-rooms?${stayQuery(stay)}`) }
export async function getPrice(draft: BookingDraft) { return apiRequest<BookingPrice>(`/api/hotels/${draft.hotelId}/rooms/${draft.roomId}/price?${stayQuery(draft)}`) }
export function validDraft(value: unknown): value is BookingDraft {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  if (!Number.isSafeInteger(v.hotelId) || Number(v.hotelId) < 1 || !Number.isSafeInteger(v.roomId) || Number(v.roomId) < 1 || !Number.isSafeInteger(v.guestCount) || Number(v.guestCount) < 1 || Number(v.guestCount) > 100) return false
  return isDate(v.checkInDate) && isDate(v.checkOutDate) && (v.checkOutDate as string) > (v.checkInDate as string)
}
