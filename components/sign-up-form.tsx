'use client'
import { useActionState } from 'react'
import Link from 'next/link'
import { registerCustomer } from '@/app/actions'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel, FieldDescription } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export function SignUpForm() {
  const [state, action, pending] = useActionState(registerCustomer, {})
  if (state.success) return <div role="status"><h2>Account created</h2><p>Your account is ready. Sign in to continue.</p><Link className="hero-link" href="/signin">Continue to sign in</Link></div>
  return <form action={action} className="w-full"><FieldGroup>
    <Field><FieldLabel htmlFor="name">Full name</FieldLabel><Input id="name" name="name" autoComplete="name" minLength={2} maxLength={100} required /></Field>
    <Field><FieldLabel htmlFor="signup-email">Email</FieldLabel><Input id="signup-email" name="email" type="email" autoComplete="email" maxLength={254} required /></Field>
    <Field><FieldLabel htmlFor="number">Phone number</FieldLabel><Input id="number" name="number" type="tel" autoComplete="tel" pattern="\+?[0-9]{7,15}" required /><FieldDescription>7–15 digits, with an optional + prefix.</FieldDescription></Field>
    <Field><FieldLabel htmlFor="signup-password">Password</FieldLabel><Input id="signup-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /><FieldDescription>Use 8–72 characters.</FieldDescription></Field>
    {state.error && <p role="alert">{state.error}</p>}
    <Button type="submit" disabled={pending}>{pending ? 'Creating account…' : 'Create account'}</Button>
    <p>Already have an account? <Link className="hero-link" href="/signin">Sign in</Link></p>
  </FieldGroup></form>
}
