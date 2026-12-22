export default function Loading() {
  return <div aria-busy="true" role="status"><span className="sr-only">Loading…</span><div className="skeleton skeleton-title"/><div className="hotel-list">{[0, 1, 2].map(i => <div key={i} className="hotel-card skeleton-card"><div className="skeleton skeleton-icon"/><div className="skeleton"/><div className="skeleton skeleton-short"/></div>)}</div></div>
}
