'use client'
import { useActionState } from 'react'
import { createBooking } from '@/app/booking-actions'
export function BookingForm() {
  const [state, action, pending] = useActionState(createBooking, {})
  return <form action={action}>{state.error && <p role="alert" className="workflow-message">{state.error}</p>}<button className="stay-button" type="submit" disabled={pending}>{pending ? 'Placing hold…' : 'Confirm and hold room'}</button></form>
}
