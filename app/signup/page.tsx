import { redirect } from 'next/navigation'
import { GuestShell } from '@/components/guest-workspace'
import { SignUpForm } from '@/components/sign-up-form'
import { getAccount } from '@/lib/account'
import { roleHref } from '@/lib/navigation'

export default async function SignUpPage() {
  const account = await getAccount()
  if (account) redirect(roleHref(account.role))
  return <GuestShell crumb="Create account"><div className="access-panel"><div className="eyebrow"><span className="eyebrow-dot"/> JOIN STAYWISE</div><h1>Create your account</h1><p>Keep your plans and bookings together in one place.</p><SignUpForm/></div></GuestShell>
}
