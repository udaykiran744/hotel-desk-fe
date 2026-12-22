'use client'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { activeSlug, roles, workspaceHref, type RoleKey } from '@/lib/navigation'

function useActive(role: RoleKey) {
  const pathname = usePathname()
  const section = pathname.split('/').filter(Boolean).slice(1).map(decodeURIComponent)
  return activeSlug(role, section)
}
function useHotel() { const value = Number(useSearchParams().get('hotel')); return Number.isSafeInteger(value) && value > 0 ? value : undefined }

export function WorkspaceNav({ role }: { role: RoleKey }) {
  const active = useActive(role), hotel = useHotel()
  return <nav aria-label={`${roles[role].label} navigation`} className="nav-list">{roles[role].items.map(entry => {
    const Icon = entry.icon, current = active === entry.slug
    return <Link key={entry.slug} href={workspaceHref(role, entry.slug, {}, hotel)} aria-current={current ? 'page' : undefined} className={current ? 'nav-link active' : 'nav-link'}><Icon size={18}/><span>{entry.label}</span>{current && <span className="active-dot"/>}</Link>
  })}</nav>
}
export function WorkspaceCrumb({ role }: { role: RoleKey }) {
  const active = useActive(role)
  const item = roles[role].items.find(entry => entry.slug === active)
  return <strong>{item?.label ?? 'Not found'}</strong>
}
