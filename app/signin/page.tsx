import {redirect} from 'next/navigation'
import {GuestShell} from '@/components/guest-workspace'
import {SignInForm} from '@/components/sign-in-form'
import {getAccount} from '@/lib/account'
import {getDraft} from '@/lib/booking-draft'
import {roleHref, safeNext} from '@/lib/navigation'

export default async function SignInPage({searchParams}: { searchParams: Promise<{ next?: string }> }) {
    const {next} = await searchParams
    const account = await getAccount()
    if (account) redirect(account.role === 'customer' && await getDraft() ? '/customer/review' : safeNext(next, account.role) ?? roleHref(account.role))
    return <GuestShell crumb="Sign in">
        <div className="access-panel">
            <div className="eyebrow"><span className="eyebrow-dot"/> ACCOUNT ACCESS</div>
            <h1>Welcome back</h1><p>Sign in to manage your stays. If you selected a room, your search will be waiting
            for you.</p><SignInForm next={typeof next === 'string' ? next : ''}/></div>
    </GuestShell>
}
