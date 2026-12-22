import Link from 'next/link'
import { ArrowLeft, ArrowRight, CalendarDays, type LucideIcon } from 'lucide-react'
import { label as statusLabel } from '@/lib/format'

export function PageHeading({ eyebrow, title, description, back, aside }: { eyebrow: string; title: string; description?: React.ReactNode; back?: { href: string; label: string }; aside?: React.ReactNode }) {
  return <>{back && <Link className="back-link" href={back.href}><ArrowLeft size={16}/> {back.label}</Link>}
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> {eyebrow.toUpperCase()}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{aside}</div></>
}

export function SectionTitle({ title, description, action, id }: { title: string; description?: string; action?: React.ReactNode; id?: string }) {
  return <div className="section-title"><div><h2 id={id}>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>
}

export function Message({ title, detail, icon: Icon = CalendarDays, alert, action }: { title: string; detail: string; icon?: LucideIcon; alert?: boolean; action?: { href: string; label: string } }) {
  return <div className="panel guest-empty" role={alert ? 'alert' : undefined}><div className="empty-icon"><Icon size={21}/></div><div><h3>{title}</h3><p>{detail}</p>{action && <Link className="hotel-card-link" href={action.href}>{action.label} <ArrowRight size={15}/></Link>}</div></div>
}

export function StatusPill({ value }: { value: string | null | undefined }) {
  return <span className="workspace-pill status-pill">{statusLabel(value).toUpperCase()}</span>
}

/** A whole-card link: every card in the app is clickable through this. */
export function CardLink({ href, icon: Icon, title, lines = [], cta, status }: { href: string; icon: LucideIcon; title: string; lines?: (React.ReactNode | null | false | undefined)[]; cta: string; status?: string | null }) {
  return <Link href={href} className="hotel-card card-link">
    <div className="card-top"><div className="hotel-card-icon"><Icon size={21}/></div>{status && <StatusPill value={status}/>}</div>
    <div><h3>{title}</h3>{lines.filter(Boolean).map((line, index) => <p className="hotel-description" key={index}>{line}</p>)}<span className="hotel-card-link">{cta} <ArrowRight size={15}/></span></div>
  </Link>
}

export function StatCard({ href, label, value, icon: Icon, hint }: { href?: string; label: string; value: React.ReactNode; icon: LucideIcon; hint?: string }) {
  const body = <><div className="stat-head"><span>{label}</span><span className="stat-icon"><Icon size={17}/></span></div><div className="stat-value">{value}</div>{hint && <p>{hint}{href && <ArrowRight size={12} className="stat-arrow"/>}</p>}</>
  return href ? <Link href={href} className="stat-card card-link">{body}</Link> : <article className="stat-card">{body}</article>
}

export function Details({ rows }: { rows: [string, React.ReactNode][] }) {
  return <dl>{rows.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value ?? '—'}</dd></div>)}</dl>
}

export function Chips({ items }: { items: { href: string; label: string; active: boolean }[] }) {
  return <nav className="filter-chips" aria-label="Filters">{items.map(item => <Link key={item.label} href={item.href} className={item.active ? 'role-link selected' : 'role-link'} aria-current={item.active ? 'true' : undefined}>{item.label}</Link>)}</nav>
}

export function CardGrid({ children }: { children: React.ReactNode }) { return <div className="hotel-list">{children}</div> }
