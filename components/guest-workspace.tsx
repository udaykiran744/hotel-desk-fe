import Link from 'next/link'
import { ArrowLeft, ArrowRight, Building2, Compass, LayoutDashboard, Layers3, LockKeyhole, MapPin, Search } from 'lucide-react'
import { roleHref, type RoleKey } from '@/lib/navigation'
import { getAccount } from '@/lib/account'
import { HotelIllustration } from '@/components/workspace'
import type { CatalogFilters, HotelListResult } from '@/services/hotels'
import type { CatalogHotel } from '@/lib/types'
import { CardLink } from '@/components/blocks'
import { SignInForm } from '@/components/sign-in-form'
import { signOut } from '@/app/actions'

function GuestSidebar() {
  return <aside className="sidebar guest-sidebar"><div className="sidebar-top">
    <Link href="/" className="brand" aria-label="Staywise home"><span className="brand-mark"><Building2 size={20} strokeWidth={1.8}/></span><span>staywise<span className="brand-dot">.</span></span></Link>
    <div className="workspace-label"><span>WORKSPACE</span><span className="workspace-pill">PUBLIC</span></div>
    <div className="workspace-name"><span className="workspace-icon"><Layers3 size={18}/></span><span><strong>Guest page</strong><small>Explore Staywise</small></span></div>
    <p className="nav-caption">DISCOVER</p><nav aria-label="Guest navigation" className="nav-list"><Link href="/" className="nav-link active"><Compass size={18}/><span>Explore hotels</span><span className="active-dot"/></Link></nav>
  </div><div className="sidebar-bottom"><div className="sidebar-note"><LockKeyhole size={17}/><div><strong>Private workspaces</strong><p>workspace access requires a verified account.<br/>__ Sign-in now __</p></div></div></div></aside>
}

export async function GuestShell({ children, crumb = 'Explore hotels' }: { children: React.ReactNode; crumb?: string }) {
  const account = await getAccount()
  return <div className="app-shell"><GuestSidebar/><div className="main-shell"><header className="topbar"><div className="breadcrumbs"><span>{account ? 'Staywise' : 'Guest workspace'}</span><span className="slash">/</span><strong>{crumb}</strong></div><div className="topbar-right">{account ? <><Link className="guest-sign-in" href={roleHref(account.role)}><LayoutDashboard size={15}/> My workspace</Link><form action={signOut}><button type="submit" className="guest-sign-in">Sign out</button></form></> : <Link className="guest-sign-in" href="/signin"><LockKeyhole size={15}/> Sign in</Link>}</div></header><main className="main-content">{children}<footer className="page-footer"><span>STAYWISE <span> / </span> HOSPITALITY, SIMPLIFIED</span><span>Explore as a guest</span></footer></main></div></div>
}

export function HotelCards({ hotels }: { hotels: CatalogHotel[] }) {
  return <div className="hotel-list">{hotels.map(hotel => <CardLink key={hotel.hotelId} href={`/hotels/${hotel.hotelId}`} icon={Building2} title={hotel.hotelName || 'Hotel'} lines={[(hotel.location || hotel.address) && <span className="hotel-location"><MapPin size={15}/>{hotel.location || hotel.address}</span>, hotel.description && <span className="line-clamp">{hotel.description}</span>]} cta="View hotel"/>)}</div>
}

export function CatalogSearch({ action, search = '', location = '' }: { action: string; search?: string; location?: string }) {
  return <form method="get" action={action} className="stay-search" role="search"><label>Hotel name<input name="search" defaultValue={search} maxLength={100} placeholder="Any hotel"/></label><label>Location<input name="location" defaultValue={location} maxLength={100} placeholder="Any city"/></label><button className="stay-button" type="submit"><Search size={15} className="inline-icon"/> Search</button>{(search || location) && <Link className="hero-link" href={`${action}#hotels`}>Clear</Link>}</form>
}

export function CatalogPager({ result, base, filters }: { result: HotelListResult; base: string; filters: CatalogFilters }) {
  if (result.status !== 'ready' || (result.page === 0 && result.last)) return null
  const href = (page: number) => `${base}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), page: String(page) })}#hotels`
  return <nav aria-label="Hotel pages" className="section-title">{result.page > 0 ? <Link className="hero-link" href={href(result.page - 1)}><ArrowLeft size={16}/> Previous hotels</Link> : <span/>}{!result.last && <Link className="hero-link" href={href(result.page + 1)}>More hotels <ArrowRight size={16}/></Link>}</nav>
}

export function CatalogResults({ result }: { result: HotelListResult }) {
  if (result.status === 'ready' && result.hotels.length > 0) return <HotelCards hotels={result.hotels}/>
  return <div className="panel guest-empty"><div className="empty-icon"><Building2 size={21}/></div><div><h3>{result.status === 'ready' ? 'No hotels match your search' : 'Hotels are not available right now'}</h3><p>{result.status === 'unconfigured' ? 'Connect the hotel backend to see available properties here.' : result.status === 'error' ? 'We couldn’t load hotels from the backend. Please try again later.' : 'Try another name or location, or check back soon.'}</p></div></div>
}

export function GuestWorkspace({ result, filters }: { result: HotelListResult; filters: CatalogFilters }) {
  return <GuestShell><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> GUEST WORKSPACE</div><h1>Welcome to Staywise</h1><p>A little inspiration for wherever you go next.</p></div></div>
    <section className="hero-card"><div className="hero-copy"><span className="hero-kicker">MADE FOR BETTER STAYS</span><h2>Find a place to feel at home.</h2><p>Explore our hotels as a guest. Booking a stay and managing it in the customer workspace requires sign-in.</p><a className="hero-link" href="#hotels">Explore hotels <ArrowRight size={16}/></a></div><HotelIllustration/></section>
    <section id="hotels" aria-labelledby="hotels-heading"><div className="section-title"><div><h2 id="hotels-heading">Explore hotels</h2><p>{result.status === 'ready' ? `${result.totalElements} ${result.totalElements === 1 ? 'property' : 'properties'} with rooms open for booking.` : 'Discover places for your next stay.'}</p></div></div>
    <div className="panel search-panel"><CatalogSearch action="/" search={filters.search} location={filters.location}/></div>
    <CatalogResults result={result}/><CatalogPager result={result} base="/" filters={filters}/>
    </section></GuestShell>
}

export function WorkspaceAccess({ role }: { role: RoleKey }) {
  return <GuestShell><div className="access-panel"><div className="empty-icon"><LockKeyhole size={21}/></div><div className="eyebrow"><span className="eyebrow-dot"/> ACCOUNT ACCESS</div><h1>Sign in to Staywise</h1><p>Sign in to open your account workspace. Your role and assigned properties are verified with the hotel backend.</p><SignInForm role={role}/><Link className="hero-link" href="/">Return to hotel exploration <ArrowRight size={16}/></Link></div></GuestShell>
}

export function WorkspaceUnavailable() {
  return <GuestShell><div className="access-panel"><div className="empty-icon"><LockKeyhole size={21}/></div><div className="eyebrow"><span className="eyebrow-dot"/> ACCOUNT ACCESS</div><h1>Workspace unavailable</h1><p>You are signed in, but your workspace cannot be determined safely. The hotel backend must provide your verified role and assigned hotels before account features can be opened.</p><form action={signOut}><button type="submit" className="guest-sign-in">Sign out</button></form><Link className="hero-link" href="/">Return to hotel exploration <ArrowRight size={16}/></Link></div></GuestShell>
}
