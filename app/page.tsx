import { GuestWorkspace } from '@/components/guest-workspace'
import { getAvailableHotels } from '@/services/hotels'

export default async function Home({ searchParams }: { searchParams: Promise<{ page?: string; search?: string; location?: string }> }) {
  const { page, search, location } = await searchParams
  const parsed = page && /^\d{1,5}$/.test(page) ? Number(page) : 0
  const filters = { search: typeof search === 'string' ? search.slice(0, 100) : '', location: typeof location === 'string' ? location.slice(0, 100) : '' }
  return <GuestWorkspace result={await getAvailableHotels(parsed, filters)} filters={filters}/>
}
