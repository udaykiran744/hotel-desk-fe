import 'server-only'
import { apiRequest } from '@/lib/api-client'
import { getSessionAuthorization } from '@/lib/auth'
import { parseAccount, type AccountData } from '@/lib/account-data'

export type { AssignedHotel } from '@/lib/account-data'
export type Account = AccountData & { authorization: string }

export async function getAccount(): Promise<Account | null> {
  const authorization = await getSessionAuthorization()
  if (!authorization) return null
  try {
    const value = await apiRequest<unknown>('/api/me', { headers: { Authorization: authorization, Accept: 'application/json' } })
    const account = parseAccount(value)
    return account ? { ...account, authorization } : null
  } catch {
    return null
  }
}
