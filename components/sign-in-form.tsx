'use client'

import {useActionState} from 'react'
import Link from 'next/link'
import {usePathname, useSearchParams} from 'next/navigation'
import {signIn} from '@/app/actions'
import {Button} from '@/components/ui/button'
import {Field, FieldGroup, FieldLabel} from '@/components/ui/field'
import {Input} from '@/components/ui/input'
import type {RoleKey} from '@/lib/navigation'

/** `next` defaults to the current page so workspace links return the user where they were. */
export function SignInForm({next, role}: { next?: string; role?: RoleKey }) {
    const pathname = usePathname(), search = useSearchParams().toString()
    const destination = next ?? (pathname && pathname !== '/signin' ? `${pathname}${search ? `?${search}` : ''}` : '')
    const [state, action, pending] = useActionState(signIn.bind(null, destination), {})
    return <form action={action} className="w-full"><FieldGroup>
        {role && role !== 'customer' && <p>Use your staff account credentials.</p>}
        <Field><FieldLabel htmlFor="email">Email</FieldLabel><Input id="email" name="email" type="email"
                                                                    autoComplete="username" maxLength={254}
                                                                    required/></Field>
        <Field><FieldLabel htmlFor="password">Password</FieldLabel><Input id="password" name="password" type="password"
                                                                          autoComplete="current-password"
                                                                          maxLength={512} required/></Field>
        {state.error && <p role="alert">{state.error}</p>}
        <Button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</Button>
        <p>New to Staywise? <Link className="hero-link" href="/signup">Create a customer account</Link>
        </p>
    </FieldGroup></form>
}
