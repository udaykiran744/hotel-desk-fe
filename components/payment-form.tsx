'use client'
import { ActionForm } from '@/components/action-form'
import { initiatePayment } from '@/app/workspace-actions'

export function PaymentForm({ bookingRef }: { bookingRef: string }) {
  return <ActionForm action={initiatePayment.bind(null, bookingRef)} submitLabel="Start payment" pendingLabel="Starting…" className="workflow-form stay-payment">
    <div className="workflow-field"><label htmlFor="paymentMethod">Payment method *</label><select id="paymentMethod" name="paymentMethod" required defaultValue=""><option value="" disabled>Choose a method</option><option value="UPI">UPI</option><option value="CARD">Card</option><option value="NET_BANKING">Net banking</option></select></div>
  </ActionForm>
}
