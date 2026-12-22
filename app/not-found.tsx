import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
export default function NotFound() {
  return <main className="main-content"><div className="access-panel"><div className="eyebrow"><span className="eyebrow-dot"/> NOT FOUND</div><h1>We couldn’t find that page</h1><p>The record may have been removed, or it belongs to another account or property.</p><Link className="hero-link" href="/">Back to Staywise <ArrowRight size={16}/></Link></div></main>
}
