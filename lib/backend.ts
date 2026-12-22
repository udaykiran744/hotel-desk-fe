import 'server-only'
import { ApiError, apiRequest } from '@/lib/api-client'
import type { Account } from '@/lib/account'

export type Loaded<T> = { ok: true; data: T } | { ok: false; status: number; message: string }

const statusMessages: Record<number, string> = {
  400: 'The request was not accepted by the hotel backend.',
  401: 'Your session has expired. Please sign in again.',
  403: 'Your account does not have access to this record.',
  404: 'This record could not be found.',
  409: 'This record changed or conflicts with another one.',
}

export function describeError(error: unknown, fallback = 'The hotel backend could not be reached. Please try again.') {
  if (error instanceof ApiError) return { status: error.status, message: error.details.message ?? statusMessages[error.status] ?? fallback }
  return { status: 0, message: fallback }
}

/** Authenticated GET — never cached, always scoped to the signed-in user's token. */
export async function load<T>(account: Account, path: string): Promise<Loaded<T>> {
  try { return { ok: true, data: await apiRequest<T>(path, { headers: { Authorization: account.authorization } }) } }
  catch (error) { return { ok: false, ...describeError(error) } }
}

export async function send<T>(account: Account, path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  return apiRequest<T>(path, { method, headers: { Authorization: account.authorization }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
}
