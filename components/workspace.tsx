import { Suspense } from 'react'
import Link from 'next/link'
import { Building2, CircleHelp, Compass, Layers3 } from 'lucide-react'
import { roles, type RoleKey } from '@/lib/navigation'
import type { Account } from '@/lib/account'
import { signOut } from '@/app/actions'
import { WorkspaceCrumb, WorkspaceNav } from '@/components/workspace-nav'

export function HotelIllustration() {
  return <div className="hotel-art" aria-hidden="true"><div className="art-sun"/><div className="art-building art-back"><i/><i/><i/><i/><i/><i/></div><div className="art-building art-front"><div className="art-roof"/><div className="art-windows"><i/><i/><i/><i/><i/><i/><i/><i/><i/></div><div className="art-door"/></div><div className="art-ground"/><div className="art-tree"><i/><b/></div></div>
}

export function WorkspaceShell({ role, account, children }: { role: RoleKey; account: Account; children: React.ReactNode }) {
  const current = roles[role]
  return <div className="app-shell"><aside className="sidebar"><div className="sidebar-top">
    <Link href="/" className="brand" aria-label="Staywise home"><span className="brand-mark"><Building2 size={20}/></span><span>staywise<span className="brand-dot">.</span></span></Link>
    <div className="workspace-label"><span>WORKSPACE</span><span className="workspace-pill">ACCOUNT</span></div>
    <div className="workspace-name"><span className="workspace-icon"><Layers3 size={18}/></span><span><strong>{current.label}</strong><small>{current.short}</small></span></div>
    <p className="nav-caption">GENERAL</p><Suspense fallback={<nav className="nav-list"/>}><WorkspaceNav role={role}/></Suspense>
    {role === 'customer' && <><p className="nav-caption">DISCOVER</p><nav className="nav-list"><Link href="/" className="nav-link"><Compass size={18}/><span>Public catalogue</span></Link></nav></>}
  </div><div className="sidebar-bottom"><div className="sidebar-note"><CircleHelp size={17}/><div><strong>Private Workspace</strong><p>Keep your account secure.</p></div></div></div></aside>
  <div className="main-shell"><header className="topbar"><div className="breadcrumbs"><span>{current.label}</span><span className="slash">/</span><Suspense fallback={<strong/>}><WorkspaceCrumb role={role}/></Suspense></div><div className="topbar-right"><span>{account.email}</span><span className="avatar" aria-hidden="true">{account.email.slice(0, 2).toUpperCase()}</span><form action={signOut}><button type="submit" className="guest-sign-in">Sign out</button></form></div></header>
  <main className="main-content">{children}<footer className="page-footer"><span>STAYWISE <span> / </span> HOSPITALITY, SIMPLIFIED</span></footer></main></div></div>
}
