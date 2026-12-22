import 'server-only'
import { backendUrl } from '@/lib/auth'

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly responseBody: string) {
    super(`Backend request failed (${status})`)
    this.name = 'ApiError'
  }
  /** Parses the GlobalExceptionHandler shapes: {reason,status} | {message} | {field: message}. */
  get details(): { message?: string; fieldErrors?: Record<string, string> } {
    try {
      const body: unknown = JSON.parse(this.responseBody)
      if (!body || typeof body !== 'object' || Array.isArray(body)) return {}
      const data = body as Record<string, unknown>
      if (typeof data.reason === 'string' && data.reason) return { message: data.reason }
      if (typeof data.message === 'string' && data.message) return { message: data.message }
      const fieldErrors = Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === 'string')) as Record<string, string>
      return Object.keys(fieldErrors).length ? { fieldErrors } : {}
    } catch { return {} }
  }
}

/** Public, non-personal data may be cached and tagged; everything else is fetched fresh. */
export type CacheFor = { revalidate: number; tags: string[] }
type RequestOptions = RequestInit & { cacheFor?: CacheFor }

export async function apiRequest<T>(path: string, { cacheFor, ...init }: RequestOptions = {}): Promise<T> {
  const baseUrl = backendUrl()
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('API path must be relative to the configured backend')
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (!headers.has('Accept')) headers.set('Accept', 'application/json')
  const cacheable = cacheFor && !headers.has('Authorization') && (!init.method || init.method === 'GET')
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
    ...init, headers, redirect: 'manual', signal: init.signal ?? AbortSignal.timeout(8000),
    ...(cacheable ? { next: { revalidate: cacheFor.revalidate, tags: cacheFor.tags } } : { cache: 'no-store' as const }),
  })
  if (!response.ok) throw new ApiError(response.status, await response.text())
  if (response.status === 204) return undefined as T
  const contentType = response.headers.get('content-type') ?? ''
  const text = await response.text()
  if (!text) return undefined as T
  return (contentType.includes('json') ? JSON.parse(text) : text) as T
}

/** Cache tags for the public catalogue, invalidated by admin mutations. */
export const tags = { catalog: 'catalog', hotel: (hotelId: number) => `hotel:${hotelId}` }
