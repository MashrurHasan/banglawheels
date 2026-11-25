/**
 * Deliverable 13.1 – Review Moderation & Flagging System (Admin)
 * Admin page showing flagged reviews. Admin can hide, restore, or delete.
 * Uses the moderate_review() SECURITY DEFINER function.
 */
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../../lib/supabase'

interface FlaggedReview {
  review_id: string
  user_id: string
  product_id: string
  rating: number
  comment: string | null
  created_at: string
  is_flagged: boolean
  is_hidden: boolean
  author_name: string | null
  products: { product_name: string; series: string | null } | null
}

type ReviewFilter = 'flagged' | 'hidden' | 'all'

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<FlaggedReview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<ReviewFilter>('flagged')
  const [busy, setBusy] = useState<string | null>(null)
  const [actionMsg, setActionMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setActionMsg(null)
    try {
      // Admin policy allows reading ALL reviews (including hidden/flagged)
      let query = supabase
        .from('reviews')
        .select(`
          review_id, user_id, product_id, rating, comment, created_at, is_flagged, is_hidden,
          products(product_name, series)
        `)
        .order('created_at', { ascending: false })

      if (filter === 'flagged') {
        query = query.eq('is_flagged', true)
      } else if (filter === 'hidden') {
        query = query.eq('is_hidden', true)
      }
      // 'all' – no extra filter

      const { data, error: err } = await query
      if (err) throw err

      const rows = (data ?? []) as unknown as Array<Omit<FlaggedReview, 'author_name'>>
      const nameMap = new Map<string, string | null>()

      if (rows.length > 0) {
        const userIds = [...new Set(rows.map((r) => r.user_id))]
        const { data: nameRows } = await supabase.rpc('review_author_names', {
          p_user_ids: userIds,
        })
        if (Array.isArray(nameRows)) {
          for (const row of nameRows as { user_id: string; full_name: string | null }[]) {
            nameMap.set(row.user_id, row.full_name)
          }
        }
      }

      setReviews(
        rows.map((r) => ({
          ...r,
          author_name: nameMap.get(r.user_id) ?? null,
        })),
      )
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load reviews')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    load()
  }, [load])

  async function handleModerate(reviewId: string, action: 'hide' | 'restore' | 'delete') {
    setBusy(reviewId)
    setActionMsg(null)
    try {
      const { data, error } = await supabase.rpc('moderate_review', {
        p_review_id: reviewId,
        p_action: action,
      })
      if (error) throw error
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- RPC returns JSON
      const result = data as any
      if (!result?.ok) throw new Error(result?.error ?? 'Moderation failed')

      if (action === 'delete') {
        setReviews((prev) => prev.filter((r) => r.review_id !== reviewId))
      } else {
        setReviews((prev) =>
          prev.map((r) =>
            r.review_id === reviewId
              ? {
                  ...r,
                  is_hidden: action === 'hide',
                  is_flagged: action === 'hide' ? true : false,
                }
              : r,
          ),
        )
      }
      setActionMsg(`Review ${action === 'hide' ? 'hidden' : action === 'restore' ? 'restored' : 'deleted'} successfully.`)
    } catch (e: unknown) {
      setActionMsg(`Error: ${e instanceof Error ? e.message : 'Could not moderate'}`)
    } finally {
      setBusy(null)
    }
  }

  const filterTabs: { key: ReviewFilter; label: string }[] = [
    { key: 'flagged', label: 'Flagged' },
    { key: 'hidden',  label: 'Hidden' },
    { key: 'all',     label: 'All Reviews' },
  ]

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-hw-dark">🚩 Review Moderation</h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage flagged reviews. Hide removes from public view; Restore makes it visible again; Delete is permanent.
        </p>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 border-b border-gray-200 pb-2">
        {filterTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`text-sm font-semibold px-4 py-1.5 rounded-t-md transition-colors ${
              filter === t.key
                ? 'bg-hw-red text-white'
                : 'text-gray-500 hover:text-hw-dark hover:bg-gray-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Action message */}
      {actionMsg && (
        <div
          className={`text-sm px-4 py-3 rounded-lg border ${
            actionMsg.startsWith('Error')
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-green-50 border-green-200 text-green-700'
          }`}
        >
          {actionMsg}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="card text-center py-12">
          <p className="text-gray-500">Loading reviews...</p>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="card text-center py-12">
          <p className="text-red-600 font-semibold mb-3">{error}</p>
          <button onClick={load} className="btn-secondary text-sm">Retry</button>
        </div>
      )}

      {/* Empty */}
      {!loading && !error && reviews.length === 0 && (
        <div className="card text-center py-16 space-y-3">
          <span className="text-5xl">✅</span>
          <h2 className="text-lg font-bold text-hw-dark">No {filter} reviews</h2>
          <p className="text-gray-500 text-sm">
            {filter === 'flagged' ? 'No reviews have been flagged.' :
             filter === 'hidden' ? 'No reviews are currently hidden.' :
             'No reviews exist yet.'}
          </p>
        </div>
      )}

      {/* Reviews table */}
      {!loading && !error && reviews.length > 0 && (
        <div className="space-y-4">
          {reviews.map((r) => {
            const productData = Array.isArray(r.products) ? r.products[0] : r.products
            const reviewer = r.author_name?.trim() || 'Verified buyer'
            const productName = productData?.product_name || r.product_id
            const isBusy = busy === r.review_id

            return (
              <div
                key={r.review_id}
                className={`card p-5 space-y-3 ${
                  r.is_hidden ? 'border-orange-200 bg-orange-50/30' :
                  r.is_flagged ? 'border-amber-200 bg-amber-50/30' : ''
                }`}
              >
                {/* Review meta */}
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-0.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-hw-dark truncate">{productName}</span>
                      {productData?.series && (
                        <span className="text-[10px] font-bold uppercase text-hw-red">{productData.series}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
                      <span>By <span className="font-medium text-gray-700">{reviewer}</span></span>
                      <span>·</span>
                      <span className="flex">
                        {[1,2,3,4,5].map((s) => (
                          <span key={s} className={s <= r.rating ? 'text-yellow-400' : 'text-gray-300'}>★</span>
                        ))}
                      </span>
                      <span>·</span>
                      <span>{new Date(r.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>

                  {/* Status badges */}
                  <div className="flex gap-1.5 flex-shrink-0 flex-wrap">
                    {r.is_hidden && (
                      <span className="text-[10px] bg-orange-100 text-orange-700 border border-orange-200 px-2 py-0.5 rounded-full font-bold uppercase">
                        Hidden
                      </span>
                    )}
                    {r.is_flagged && !r.is_hidden && (
                      <span className="text-[10px] bg-amber-100 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-bold uppercase">
                        Flagged
                      </span>
                    )}
                  </div>
                </div>

                {/* Comment */}
                {r.comment && (
                  <p className="text-sm text-gray-700 leading-relaxed bg-white rounded-lg px-3 py-2 border border-gray-100">
                    {r.comment}
                  </p>
                )}
                {!r.comment && (
                  <p className="text-xs text-gray-400 italic">No written comment.</p>
                )}

                {/* Actions */}
                <div className="flex gap-2 flex-wrap pt-1">
                  {!r.is_hidden && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleModerate(r.review_id, 'hide')}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-orange-100 text-orange-700 hover:bg-orange-200 border border-orange-200 disabled:opacity-50 transition-colors"
                    >
                      {isBusy ? '...' : '🙈 Hide'}
                    </button>
                  )}
                  {r.is_hidden && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleModerate(r.review_id, 'restore')}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-green-100 text-green-700 hover:bg-green-200 border border-green-200 disabled:opacity-50 transition-colors"
                    >
                      {isBusy ? '...' : '✅ Restore'}
                    </button>
                  )}
                  {!r.is_hidden && r.is_flagged && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleModerate(r.review_id, 'restore')}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 disabled:opacity-50 transition-colors"
                    >
                      {isBusy ? '...' : '↩ Unflag'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      if (confirm('Delete this review permanently? This cannot be undone.')) {
                        handleModerate(r.review_id, 'delete')
                      }
                    }}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-red-100 text-red-700 hover:bg-red-200 border border-red-200 disabled:opacity-50 transition-colors"
                  >
                    {isBusy ? '...' : '🗑 Delete'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
