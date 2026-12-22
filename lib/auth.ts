import 'server-only'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'

const cookieName = '__Host-staywise-session'
type Session = { authorization: string; expiresAt: number }

function sessionKey() {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters')
  return createHash('sha256').update(secret).digest()
}

export function backendUrl() {
  const value = process.env.NEXT_PUBLIC_API_BASE_URL
  if (!value) throw new Error('Backend URL is not configured')
  const url = new URL(value)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  // Plain HTTP is only allowed for a backend on this machine: always in dev, and in production only with ALLOW_LOCAL_HTTP_BACKEND=true.
  const localHttpAllowed = local && url.protocol === 'http:' && (process.env.NODE_ENV !== 'production' || process.env.ALLOW_LOCAL_HTTP_BACKEND === 'true')
  if (url.protocol !== 'https:' && !localHttpAllowed) throw new Error('The backend must use HTTPS')
  if (url.username || url.password || url.search || url.hash) throw new Error('Invalid backend URL')
  return `${url.toString().replace(/\/$/, '')}/`
}

export async function createSession(email: string, password: string): Promise<'valid' | 'invalid' | 'unavailable'> {
  try {
    const key = sessionKey()
    const response = await fetch(`${backendUrl()}api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ email, password }), cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(8000) })
    if ([400, 401, 403].includes(response.status)) return 'invalid'
    if (!response.ok) return 'unavailable'
    const data: unknown = await response.json()
    if (!data || typeof data !== 'object') return 'unavailable'
    const result = data as Record<string, unknown>
    if (result.tokenType !== 'Bearer' || typeof result.accessToken !== 'string' || !result.accessToken || result.accessToken.length > 3000 || !Number.isSafeInteger(result.expiresInSeconds) || Number(result.expiresInSeconds) < 1) return 'unavailable'
    const duration = Math.min(Number(result.expiresInSeconds), 86400)
    const payload: Session = { authorization: `Bearer ${result.accessToken}`, expiresAt: Date.now() + duration * 1000 }
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()])
    const value = [iv, cipher.getAuthTag(), encrypted].map(part => part.toString('base64url')).join('.')
    ;(await cookies()).set(cookieName, value, { httpOnly: true, secure: true, sameSite: 'none', path: '/', maxAge: duration })
    return 'valid'
  } catch { return 'unavailable' }
}

export async function getSessionAuthorization(): Promise<string | null> {
  try {
    const value = (await cookies()).get(cookieName)?.value
    if (!value || value.length > 6000) return null
    const parts = value.split('.')
    if (parts.length !== 3) return null
    const [iv, tag, encrypted] = parts.map(part => Buffer.from(part, 'base64url'))
    const decipher = createDecipheriv('aes-256-gcm', sessionKey(), iv)
    decipher.setAuthTag(tag)
    const payload = JSON.parse(Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8')) as Session
    if (typeof payload.authorization !== 'string' || !payload.authorization.startsWith('Bearer ') || typeof payload.expiresAt !== 'number' || payload.expiresAt <= Date.now()) return null
    return payload.authorization
  } catch { return null }
}
export async function getSession(): Promise<boolean> { return (await getSessionAuthorization()) !== null }
export async function clearSession() { (await cookies()).set(cookieName, '', { httpOnly: true, secure: true, sameSite: 'none', path: '/', maxAge: 0 }) }
