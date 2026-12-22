import 'server-only'
import { cookies } from 'next/headers'
import { validDraft, type BookingDraft } from '@/services/hotels'

const name = '__Host-staywise-booking'
export async function getDraft(): Promise<BookingDraft | null> {
  try { const value = (await cookies()).get(name)?.value; if (!value || value.length > 1000) return null; const parsed: unknown = JSON.parse(value); return validDraft(parsed) ? parsed : null } catch { return null }
}
export async function saveDraft(draft: BookingDraft) { (await cookies()).set(name, JSON.stringify(draft), { httpOnly: true, secure: true, sameSite: 'none', path: '/', maxAge: 60 * 60 * 24 }) }
export async function clearDraft() { (await cookies()).set(name, '', { httpOnly: true, secure: true, sameSite: 'none', path: '/', maxAge: 0 }) }
