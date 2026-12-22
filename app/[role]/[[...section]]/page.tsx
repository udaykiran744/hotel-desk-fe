import { notFound, redirect } from 'next/navigation'
import { getAccount } from '@/lib/account'
import { activeSlug, isRole, roleHref } from '@/lib/navigation'
import { CustomerContent } from '@/components/workspace/customer'
import { PropertyContent } from '@/components/workspace/property'
import { SystemContent } from '@/components/workspace/system'

export type Query = Record<string, string | undefined>

export default async function RolePage({ params, searchParams }: { params: Promise<{ role: string; section?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role, section = [] } = await params
  if (!isRole(role)) notFound()
  const path = section.map(decodeURIComponent)
  if (activeSlug(role, path) === null) notFound()
  const account = await getAccount()
  if (!account) return null // the layout renders the sign-in panel
  if (account.role !== role) redirect(roleHref(account.role))
  const raw = await searchParams
  const query: Query = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, typeof value === 'string' ? value.slice(0, 200) : undefined]))
  const [slug = '', id] = path
  if (role === 'customer') return <CustomerContent slug={slug} id={id} account={account} query={query}/>
  if (role === 'system-admin') return <SystemContent slug={slug} id={id} account={account} query={query}/>
  // Staff: the property comes from /api/me assignments, optionally chosen with ?hotel=
  const hotel = query.hotel ? account.hotels.find(item => String(item.hotelId) === query.hotel) : account.hotels[0]
  if (query.hotel && !hotel) notFound()
  return <PropertyContent role={role} slug={slug} id={id} account={account} hotel={hotel} query={query}/>
}
