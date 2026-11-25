/**
 * Deliverable 11.2 – Collector Public Showcase Profile View
 * Displays a collector's public showcases and the items within them.
 * Private showcases are never shown (enforced by RLS + filter).
 *
 * Collector name is resolved via public.public_collector_names() RPC so
 * that guests (anon) can read it without hitting the profiles RLS wall.
 */
import { useEffect, useState, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

interface CollectorProfile {
  full_name: string | null
  id: string
}

interface PublicShowcase {
  collection_id: string
  title: string
  description: string | null
  created_at: string
  items: ShowcaseItem[]
  loadingItems: boolean
  expanded: boolean
}

interface ShowcaseItem {
  collection_item_id: string
  model_name: string | null
  photo_url: string | null
  notes: string | null
  product_id: string | null
  product?: {
    product_id: string
    product_name: string
    series: string | null
    price: number
    product_images: { image_url: string; sort_order: number }[]
  } | null
}

export default function ShowcaseProfilePage() {
  const { userId } = useParams<{ userId: string }>()

  const [collector, setCollector] = useState<CollectorProfile | null>(null)
  const [showcases, setShowcases] = useState<PublicShowcase[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setError(null)
    try {
      // Resolve collector name via SECURITY DEFINER RPC – safe for anon guests.
      // Direct .from('profiles') would be blocked by RLS for unauthenticated users.
      const { data: nameRows, error: nameErr } = await supabase.rpc(
        'public_collector_names',
        { p_user_ids: [userId] },
      )
      if (nameErr) throw nameErr

      const nameRow = Array.isArray(nameRows)
        ? (nameRows as { user_id: string; full_name: string | null }[])[0]
        : null

      // If the RPC returns nothing, this user has no public collections – treat
      // as "not found" so we show a friendly error rather than a blank profile.
      if (!nameRow) throw new Error('Collector not found or has no public showcases')

      setCollector({ id: userId, full_name: nameRow.full_name })

      // Fetch only PUBLIC collections (RLS also enforces this for anon)
      const { data: cols, error: colErr } = await supabase
        .from('collections')
        .select('collection_id, title, description, created_at')
        .eq('user_id', userId)
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })

      if (colErr) throw colErr

      setShowcases(
        (cols ?? []).map((c) => ({
          collection_id: c.collection_id,
          title: c.title,
          description: c.description,
          created_at: c.created_at,
          items: [],
          loadingItems: false,
          expanded: false,
        })),
      )
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load profile')
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    load()
  }, [load])

  async function toggleShowcase(collectionId: string) {
    setShowcases((prev) =>
      prev.map((s) =>
        s.collection_id === collectionId ? { ...s, expanded: !s.expanded } : s,
      ),
    )

    const target = showcases.find((s) => s.collection_id === collectionId)
    if (!target || target.expanded || target.items.length > 0) return

    // Lazy-load items
    setShowcases((prev) =>
      prev.map((s) =>
        s.collection_id === collectionId ? { ...s, loadingItems: true } : s,
      ),
    )
    try {
      const { data, error: itemErr } = await supabase
        .from('collection_items')
        .select(`
          collection_item_id, model_name, photo_url, notes, product_id,
          product:products(product_id, product_name, series, price, product_images(image_url, sort_order))
        `)
        .eq('collection_id', collectionId)
        .order('created_at', { ascending: true })

      if (itemErr) throw itemErr

      setShowcases((prev) =>
        prev.map((s) =>
          s.collection_id === collectionId
            ? { ...s, items: (data as unknown as ShowcaseItem[]) ?? [], loadingItems: false }
            : s,
        ),
      )
    } catch {
      setShowcases((prev) =>
        prev.map((s) =>
          s.collection_id === collectionId ? { ...s, loadingItems: false } : s,
        ),
      )
    }
  }

  if (loading) {
    return (
      <div className="card text-center py-16">
        <p className="text-gray-500">Loading collector profile...</p>
      </div>
    )
  }

  if (error || !collector) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 font-semibold mb-3">{error ?? 'Collector not found'}</p>
        <Link to="/discover" className="btn-primary text-sm">
          ← Back to Discovery
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <nav className="text-xs text-gray-500 flex items-center gap-1.5">
        <Link to="/discover" className="hover:text-hw-red">Discovery Feed</Link>
        <span>/</span>
        <span className="text-hw-dark font-medium">{collector.full_name || 'Collector'}</span>
      </nav>

      {/* Collector header */}
      <div className="card p-6 flex items-center gap-5">
        <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center text-2xl font-bold text-gray-500 flex-shrink-0">
          {collector.full_name ? collector.full_name.charAt(0).toUpperCase() : '?'}
        </div>
        <div>
          <h1 className="text-xl font-bold text-hw-dark">
            {collector.full_name || 'Collector'}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {showcases.length} public showcase{showcases.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Showcases */}
      {showcases.length === 0 ? (
        <div className="card text-center py-16 space-y-3">
          <span className="text-5xl">🏎</span>
          <h2 className="text-lg font-bold text-hw-dark">No public showcases</h2>
          <p className="text-gray-500 text-sm">This collector hasn't shared any showcases yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {showcases.map((s) => (
            <div key={s.collection_id} className="card overflow-hidden">
              {/* Showcase header – clickable to expand */}
              <button
                type="button"
                onClick={() => toggleShowcase(s.collection_id)}
                className="w-full text-left p-5 flex items-start justify-between gap-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <h2 className="font-bold text-hw-dark text-base truncate">{s.title}</h2>
                  {s.description && (
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{s.description}</p>
                  )}
                  <p className="text-[11px] text-gray-400 mt-1">
                    {new Date(s.created_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                </div>
                <span className="text-gray-400 text-sm flex-shrink-0 mt-1">
                  {s.expanded ? '▲' : '▼'}
                </span>
              </button>

              {/* Items panel */}
              {s.expanded && (
                <div className="border-t border-gray-100 bg-gray-50 p-4">
                  {s.loadingItems ? (
                    <p className="text-xs text-gray-500 text-center py-6">Loading items...</p>
                  ) : s.items.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-6">No items in this showcase yet.</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {s.items.map((item) => {
                        const displayName =
                          item.product?.product_name ?? item.model_name ?? 'Unnamed'
                        const photoUrl =
                          item.photo_url ??
                          (item.product?.product_images
                            ? [...(item.product.product_images)].sort(
                                (a, b) => a.sort_order - b.sort_order,
                              )[0]?.image_url
                            : null) ??
                          null

                        return (
                          <div
                            key={item.collection_item_id}
                            className="bg-white rounded-xl border border-gray-200 overflow-hidden"
                          >
                            <div className="w-full h-28 bg-gray-100 flex items-center justify-center overflow-hidden">
                              {photoUrl ? (
                                <img
                                  src={photoUrl}
                                  alt={displayName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-3xl opacity-30">🏎</span>
                              )}
                            </div>
                            <div className="p-2.5">
                              <p className="text-xs font-semibold text-hw-dark truncate">{displayName}</p>
                              {item.product?.series && (
                                <p className="text-[10px] text-hw-red font-semibold uppercase truncate mt-0.5">
                                  {item.product.series}
                                </p>
                              )}
                              {item.notes && (
                                <p className="text-[10px] text-gray-400 truncate mt-0.5">{item.notes}</p>
                              )}
                              {item.product_id && (
                                <Link
                                  to={`/products/${item.product_id}`}
                                  className="text-[10px] text-hw-red hover:underline font-medium mt-1 inline-block"
                                >
                                  View in shop →
                                </Link>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
