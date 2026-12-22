// Mirrors the Spring Boot DTOs in org.hotel.desk.dto.response (source of truth over openapi.json).
export type BookingStatus = 'PENDING' | 'HELD' | 'CONFIRMED' | 'FAILED' | 'EXPIRED' | 'CANCELLED' | 'CHECKED_IN' | 'CHECKED_OUT'
export type RoomStatus = 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE'
export type HotelStatus = 'ACTIVE' | 'INACTIVE'
export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED'
export type PaymentMethod = 'UPI' | 'CARD' | 'NET_BANKING'
export type PaymentStatus = 'INITIATED' | 'PENDING' | 'SUCCESS' | 'FAILED'
export type UserRole = 'SYSTEM_ADMIN' | 'HOTEL_ADMIN' | 'FRONT_DESK' | 'CUSTOMER'

export const bookingStatuses: BookingStatus[] = ['HELD', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'EXPIRED', 'FAILED', 'PENDING']
export const roomStatuses: RoomStatus[] = ['ACTIVE', 'MAINTENANCE', 'INACTIVE']
export const paymentMethods: PaymentMethod[] = ['UPI', 'CARD', 'NET_BANKING']

/** CustomerHotelResponse */
export type CatalogHotel = { hotelId: number; hotelName: string; location: string; address: string; description: string | null }
/** CustomerHotelPageResponse */
export type CatalogHotelPage = { hotels: CatalogHotel[]; page: number; size: number; totalElements: number; totalPages: number; last: boolean }
/** HotelResponse */
export type Hotel = CatalogHotel & { hotelStatus: HotelStatus; createdAt: string | null }
/** RoomTypeResponse */
export type RoomType = { roomTypeId: number; typeName: string; description: string | null; capacity: number; basePrice: number }
/** RoomResponse */
export type Room = { roomId: number; roomTypeId: number; typeName: string; roomNumber: string; roomStatus: RoomStatus }
/** AvailableRoomResponse */
export type AvailableRoom = { roomId: number; roomNumber: string; roomTypeId: number; typeName: string; capacity: number; basePrice: number }
/** BookingPriceResponse */
export type BookingPrice = { hotelId: number; roomId: number; roomNumber: string; roomType: string; guestCount: number; checkInDate: string; checkOutDate: string; numberOfNights: number; pricePerNight: number; totalAmount: number }
/** BookingResponse (front desk / create / cancel) */
export type Booking = { bookingRef: string; roomId: number; roomNumber: string; checkInDate: string; checkOutDate: string; guestCount: number; totalAmount: number; bookingStatus: BookingStatus; expiresAt: string | null; actualCheckIn: string | null; actualCheckOut: string | null; guestName: string; guestPhone: string }
/** CustomerBookingResponse */
export type CustomerBooking = { bookingRef: string; hotelId: number; hotelName: string; roomId: number; roomNumber: string; checkInDate: string; checkOutDate: string; guestCount: number; totalAmount: number; bookingStatus: BookingStatus; expiresAt: string | null }
/** HotelBookingResponse */
export type HotelBooking = { bookingRef: string; roomNumber: string; guestName: string; guestPhone: string; checkInDate: string; checkOutDate: string; guestCount: number; totalAmount: number; bookingStatus: BookingStatus }
/** CustomerBookingPageResponse / HotelBookingPageResponse (cursor = last bookingId) */
export type CursorPage<T> = { items: T[]; nextCursor: number | null }
/** PaymentResponse */
export type Payment = { paymentRef: string; bookingRef: string; amount: number; paymentStatus: PaymentStatus; paymentMethod: PaymentMethod; createdAt: string | null }
/** CustomerProfileResponse */
export type CustomerProfile = { customerId: number; name: string; phone: string; email: string }
/** HotelStaffResponse */
export type HotelStaff = { assignmentId: number; userId: number; email: string; role: UserRole; status: AccountStatus; assignedAt: string | null }
/** HotelDashboardResponse */
export type HotelDashboard = { hotelId: number; totalRooms: number; activeRooms: number; occupiedRooms: number; reservedRooms: number; availableRooms: number; todayArrivals: number; todayDepartures: number; occupancyRate: number }
/** SystemDashboardResponse */
export type SystemDashboard = { totalHotels: number; activeHotels: number; inactiveHotels: number; totalCustomers: number; totalHotelAdmins: number; totalFrontDeskStaff: number; totalRooms: number; totalBookings: number }
