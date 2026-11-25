/**
 * Deliverable 11.1 – Collector Showcase Discovery Feed
 * Public page listing public collections with cover photo, title,
 * collector name, and item count. Paginated, 12 per page.
 *
 * Names are resolved via public.public_collector_names() RPC so that
 * guests (anon) can read them without hitting the profiles RLS wall.
 */
import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

const PAGE_SIZE = 12

interface ShowcaseCard {
  collection_id: string
  user_id: string
  title: string
  description: string | null
  created_at: string
  item_count: number
  cover_url: string | null
  collector_name: string | null
}

export default function DiscoveryFeedPage() {
  const [showcases, setShowcases] = useState<ShowcaseCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [totalCount, setTotalCount] = useState<number | null>(null)

  const loadShowcases = useCallback(async (pageIndex: number) => {
    setLoading(true)
    setError(null)
    try {
      const from = pageIndex * PAGE_SIZE
      const to   = from + PAGE_SIZE - 1

      // Count total public collections
      const { count } = await supabase
        .from('collections')
        .select('*', { count: 'exact', head: true })
        .eq('visibility', 'public')

      setTotalCount(count ?? 0)

      // Fetch the page of public collections (no profile join – RLS blocks guests)
      const { data: cols, error: colErr } = await supabase
        .from('collections')
        .select('collection_id, user_id, title, description, created_at')
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })
        .range(from, to)

      if (colErr) throw colErr

      const rows = (cols ?? []) as Array<{
        collection_id: string
        user_id: string
        title: string
        description: string | null
        created_at: string
      }>

      if (rows.length === 0) {
        setShowcases([])
        setHasMore(false)
        return
      }

      // Resolve collector names via SECURITY DEFINER RPC (safe for anon)
      const userIds = [...new Set(rows.map((r) => r.user_id))]
      const { data: nameRows } = await supabase.rpc('public_collector_names', {
        p_user_ids: userIds,
      })
      const nameMap = new Map<string, string | null>()
      if (Array.isArray(nameRows)) {
        for (const row of nameRows as { user_id: string; full_name: string | null }[]) {
          nameMap.set(row.user_id, row.full_name)
        }
      }

      // For each collection fetch item count + first cover photo
      const cards: ShowcaseCard[] = await Promise.all(
        rows.map(async (c) => {
          const [countRes, coverRes] = await Promise.all([
            supabase
              .from('collection_items')
              .select('*', { count: 'exact', head: true })
              .eq('collection_id', c.collection_id),
            supabase
              .from('collection_items')
              .select('photo_url')
              .eq('collection_id', c.collection_id)
              .not('photo_url', 'is', null)
              .order('created_at', { ascending: true })
              .limit(1)
              .maybeSingle(),
          ])

          return {
            collection_id: c.collection_id,
            user_id: c.user_id,
            title: c.title,
            description: c.description,
            created_at: c.created_at,
            item_count: countRes.count ?? 0,
            cover_url: coverRes.data?.photo_url ?? null,
            collector_name: nameMap.get(c.user_id) ?? null,
          }
        }),
      )

      setShowcases(cards)
      setHasMore(from + PAGE_SIZE < (count ?? 0))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load showcases')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadShowcases(page)
  }, [loadShowcases, page])

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-hw-dark">🌍 Community Showcase Feed</h1>
        <p className="text-sm text-gray-500 mt-1">
          Discover public Hot Wheels collections shared by collectors around the community.
          {totalCount !== null && (
            <span className="ml-2 font-medium text-gray-700">
              {totalCount} showcase{totalCount !== 1 ? 's' : ''} published
            </span>
          )}
        </p>
      </div>

      {/* Loading */}
      {loading && (
        <div className="card text-center py-16">
          <p className="text-gray-500">Loading showcases...</p>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="card text-center py-12">
          <p className="text-red-600 font-semibold mb-3">{error}</p>
          <button onClick={() => loadShowcases(page)} className="btn-secondary text-sm">
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && showcases.length === 0 && (
        <div className="card text-center py-20 space-y-4">
          <span className="text-6xl">🏎</span>
          <h2 className="text-xl font-bold text-hw-dark">No public showcases yet</h2>
          <p className="text-gray-500 text-sm max-w-sm mx-auto">
            Be the first! Create a collection and set it to public to appear here.
          </p>
          <Link to="/collections" className="btn-primary inline-block text-sm px-5 py-2.5">
            Start My Showcase
          </Link>
        </div>
      )}

      {/* Showcase grid */}
      {!loading && !error && showcases.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {showcases.map((s) => (
              <Link
                key={s.collection_id}
                to={`/collectors/${s.user_id}`}
                className="card overflow-hidden group hover:shadow-md hover:border-hw-red/40 transition-all"
              >
                {/* Cover photo */}
                <div className="w-full h-40 bg-gray-100 flex items-center justify-center overflow-hidden">
                  {s.cover_url ? (
                    <img
                      src={s.cover_url}
                      alt={s.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <span className="text-5xl opacity-30">🏎</span>
                  )}
                </div>

                {/* Info */}
                <div className="p-4">
                  <h2 className="font-bold text-hw-dark text-sm truncate group-hover:text-hw-red transition-colors">
                    {s.title}
                  </h2>
                  {s.description && (
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{s.description}</p>
                  )}
                  <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                    <span className="font-medium text-gray-700 truncate max-w-[55%]">
                      👤 {s.collector_name || 'Collector'}
                    </span>
                    <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-semibold">
                      {s.item_count} item{s.item_count !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="btn-secondary text-sm px-4 py-2 disabled:opacity-40"
            >
              ← Previous
            </button>
            <span className="text-xs text-gray-500">
              Page {page + 1} of {Math.max(1, Math.ceil((totalCount ?? 0) / PAGE_SIZE))}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={!hasMore}
              className="btn-secondary text-sm px-4 py-2 disabled:opacity-40"
            >
              Next →
            </button>
          </div>
        </>
      )}
    </div>
  )
}
