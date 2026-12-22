'use server'

import { redirect } from 'next/navigation'
import { clearSession, createSession } from '@/lib/auth'
import { getAccount } from '@/lib/account'
import { clearDraft, getDraft } from '@/lib/booking-draft'
import { roleHref, safeNext } from '@/lib/navigation'
import { ApiError, apiRequest } from '@/lib/api-client'

export type SignInState = { error?: string; success?: boolean }
export async function signIn(next: string, _previousState: SignInState, formData: FormData): Promise<SignInState> {
  const email = formData.get('email')
  const password = formData.get('password')
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254 || typeof password !== 'string' || !password || password.length > 512) return { error: 'Enter a valid email and password.' }
  const result = await createSession(email.trim(), password)
  if (result === 'invalid') return { error: 'Email or password was not accepted.' }
  if (result === 'unavailable') return { error: 'Sign-in is unavailable. Please try again later.' }
  const account = await getAccount()
  if (!account) { await clearSession(); return { error: 'Your account could not be verified. Please try again later.' } }
  // A selected stay wins for customers; otherwise return to the page that asked for sign-in (same role only).
  if (account.role === 'customer' && await getDraft()) redirect('/customer/review')
  redirect(safeNext(next, account.role) ?? roleHref(account.role))
}
export async function registerCustomer(_previousState: SignInState, formData: FormData): Promise<SignInState> {
  const email = formData.get('email'), password = formData.get('password'), name = formData.get('name'), number = formData.get('number')
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254 || typeof password !== 'string' || password.length < 8 || password.length > 72 || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100 || typeof number !== 'string' || !/^\+?[0-9]{7,15}$/.test(number)) return { error: 'Check your name, email, phone number and password.' }
  try {
    await apiRequest('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: email.trim(), password, name: name.trim(), number }) })
    return { success: true }
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return { error: 'An account with this email may already exist.' }
    if (error instanceof ApiError && error.status === 400) { const { message, fieldErrors } = error.details; return { error: message ?? (fieldErrors ? Object.values(fieldErrors).join(' ') : 'The backend rejected these details. Check the fields and try again.') } }
    return { error: 'Registration is unavailable. Please try again later.' }
  }
}
export async function signOut() { await clearSession(); await clearDraft(); redirect('/') }
