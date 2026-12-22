import { BedDouble, Building2, CalendarDays, ClipboardList, DoorOpen, LayoutDashboard, Search, Settings2, ShieldCheck, UsersRound, WalletCards, type LucideIcon } from 'lucide-react'

export type RoleKey = 'customer' | 'system-admin' | 'hotel-admin' | 'front-desk'
type NavItem = { label: string; slug: string; icon: LucideIcon; description: string }
type Role = { label: string; short: string; intro: string; items: NavItem[]; details: Record<string, string> }

/** `details` maps a section that accepts a record id (e.g. /hotel-admin/rooms/12) to the nav item it belongs to. */
export const roles: Record<RoleKey, Role> = {
  customer: { label: 'Customer', short: 'Guest workspace', intro: 'A thoughtful place to plan and keep track of your stays.', details: { bookings: 'bookings' }, items: [
    { label: 'Overview', slug: '', icon: LayoutDashboard, description: 'Your stays, all in one place.' },
    { label: 'Explore hotels', slug: 'hotels', icon: Building2, description: 'Browse the hotels available for your next stay.' },
    { label: 'My bookings', slug: 'bookings', icon: CalendarDays, description: 'Keep track of your upcoming and past stays.' },
    { label: 'Payments', slug: 'payments', icon: WalletCards, description: 'Review payments associated with your bookings.' },
    { label: 'Account', slug: 'profile', icon: Settings2, description: 'View and update your customer profile.' },
  ] },
  'system-admin': { label: 'System Admin', short: 'System workspace', intro: 'A clear view of your properties and administrators.', details: { hotels: 'hotels' }, items: [
    { label: 'Dashboard', slug: '', icon: LayoutDashboard, description: 'A system-wide view of your workspace.' },
    { label: 'Hotels', slug: 'hotels', icon: Building2, description: 'Create properties and control their status.' },
    { label: 'Hotel administrators', slug: 'administrators', icon: ShieldCheck, description: 'Review hotel administrator accounts.' },
  ] },
  'hotel-admin': { label: 'Hotel Admin', short: 'Property workspace', intro: 'Everything you need to oversee your property.', details: { 'room-types': 'room-types', rooms: 'rooms', bookings: 'bookings' }, items: [
    { label: 'Dashboard', slug: '', icon: LayoutDashboard, description: 'A snapshot of your property.' },
    { label: 'Hotel profile', slug: 'hotel', icon: Building2, description: 'Manage your property information.' },
    { label: 'Room types', slug: 'room-types', icon: BedDouble, description: 'Organize room types and their pricing.' },
    { label: 'Rooms', slug: 'rooms', icon: BedDouble, description: 'Manage rooms and their status.' },
    { label: 'Bookings', slug: 'bookings', icon: CalendarDays, description: 'Review and manage reservations at your property.' },
    { label: 'Today’s arrivals', slug: 'arrivals', icon: DoorOpen, description: 'Confirmed guests checking in today.' },
    { label: 'Today’s departures', slug: 'departures', icon: ClipboardList, description: 'Guests scheduled to check out today.' },
    { label: 'Staff', slug: 'staff', icon: UsersRound, description: 'View staff and create front desk accounts.' },
  ] },
  'front-desk': { label: 'Front Desk', short: 'Operations workspace', intro: 'A little more clarity for every guest arrival.', details: { bookings: 'lookup' }, items: [
    { label: 'Dashboard', slug: '', icon: LayoutDashboard, description: 'Your daily operations at a glance.' },
    { label: 'Today’s arrivals', slug: 'arrivals', icon: DoorOpen, description: 'Confirmed guests checking in today.' },
    { label: 'Today’s departures', slug: 'departures', icon: ClipboardList, description: 'Guests scheduled to check out today.' },
    { label: 'Booking lookup', slug: 'lookup', icon: Search, description: 'Find a booking using its reference.' },
  ] },
}
export const roleKeys = Object.keys(roles) as RoleKey[]
export function isRole(value: string): value is RoleKey { return (roleKeys as string[]).includes(value) }
export function roleHref(role: RoleKey, slug = '') { return `/${role}${slug ? `/${slug}` : ''}` }
/** Builds a workspace link and keeps the selected property (?hotel=) for staff roles. */
export function workspaceHref(role: RoleKey, path = '', params: Record<string, string | number | undefined | null> = {}, hotelId?: number) {
  const query = new URLSearchParams()
  if (hotelId && (role === 'hotel-admin' || role === 'front-desk')) query.set('hotel', String(hotelId))
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  const qs = query.toString()
  return `${roleHref(role, path)}${qs ? `?${qs}` : ''}`
}
/** Resolves the nav item that should appear active for a path like ['rooms', '12']. */
export function activeSlug(role: RoleKey, section: string[]) {
  if (section.length === 0) return ''
  if (section.length === 1) return roles[role].items.some(item => item.slug === section[0]) ? section[0] : null
  if (section.length === 2 && Object.hasOwn(roles[role].details, section[0])) return roles[role].details[section[0]]
  return null
}
/** Only allow same-origin workspace paths as post-login destinations. */
export function safeNext(next: unknown, role: RoleKey): string | null {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.includes('\\') || next.length > 300) return null
  return next === `/${role}` || next.startsWith(`/${role}/`) || next.startsWith(`/${role}?`) || next.startsWith('/hotels/') ? next : null
}
