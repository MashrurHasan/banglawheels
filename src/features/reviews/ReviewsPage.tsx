/**
 * Deliverable 12.2 – Public Product Reviews & Aggregate Rating Display
 * Deliverable 13.1 – Flag button for logged-in users
 * Reviews list + average rating + review count.
 * Guests can read; hidden/flagged reviews excluded from public view.
 * Reusable as a standalone page and embedded in ProductDetailPage.
 */
import { useEffect, useState, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { isActive } from '../../config/sprints'

interface ProductSummary {
  product_id: string
  product_name: string
  series: string | null
}

interface Review {
  review_id: string
  user_id: string
  rating: number
  comment: string | null
  created_at: string
  is_flagged: boolean
  author_name: string | null
}

interface RatingSummary {
  avg_rating: number | null
  review_count: number
}

function StarDisplay({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'lg' }) {
  const cls = size === 'lg' ? 'text-2xl' : 'text-sm'
  return (
    <span className={`${cls} leading-none`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <span key={s} className={s <= Math.round(rating) ? 'text-yellow-400' : 'text-gray-300'}>
          ★
        </span>
      ))}
    </span>
  )
}

export function ProductReviewsBlock({ productId }: { productId: string }) {
  const { user, role } = useAuth()
  const [reviews, setReviews] = useState<Review[]>([])
  const [summary, setSummary] = useState<RatingSummary>({ avg_rating: null, review_count: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [flagging, setFlagging] = useState<string | null>(null)
  const [flagMsg, setFlagMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // Aggregate from view
      const { data: sumData } = await supabase
        .from('product_rating_summary')
        .select('avg_rating, review_count')
        .eq('product_id', productId)
        .maybeSingle()

      setSummary({
        avg_rating: sumData?.avg_rating ?? null,
        review_count: sumData?.review_count ?? 0,
      })

      // Individual reviews (RLS excludes hidden + flagged for public)
      const { data: revData, error: revErr } = await supabase
        .from('reviews')
        .select('review_id, user_id, rating, comment, created_at, is_flagged')
        .eq('product_id', productId)
        .order('created_at', { ascending: false })

      if (revErr) throw revErr

      const rows = (revData ?? []) as Array<Omit<Review, 'author_name'>>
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
  }, [productId])

  useEffect(() => {
    load()
  }, [load])

  async function handleFlag(reviewId: string) {
    if (!user) return
    setFlagging(reviewId)
    setFlagMsg(null)
    try {
      const { data, error } = await supabase.rpc('flag_review', {
        p_review_id: reviewId,
        p_flag: true,
      })
      if (error) throw error
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- RPC returns JSON
      const result = data as any
      if (!result?.ok) throw new Error(result?.error ?? 'Could not flag review')
      setFlagMsg('Review flagged for moderation. Thank you!')
      // Remove from view (it's now flagged, RLS will hide on next load)
      setReviews((prev) => prev.filter((r) => r.review_id !== reviewId))
    } catch (e: unknown) {
      setFlagMsg(e instanceof Error ? e.message : 'Could not flag review')
    } finally {
      setFlagging(null)
    }
  }

  if (loading) {
    return <p className="text-xs text-gray-500 py-4 text-center">Loading reviews...</p>
  }

  if (error) {
    return <p className="text-xs text-red-600 py-4">{error}</p>
  }

  return (
    <div className="space-y-5">
      {/* Rating summary */}
      <div className="flex items-center gap-5 flex-wrap">
        {summary.review_count > 0 ? (
          <>
            <div className="text-center">
              <div className="text-4xl font-extrabold text-hw-dark leading-none">
                {summary.avg_rating?.toFixed(1) ?? '—'}
              </div>
              <StarDisplay rating={summary.avg_rating ?? 0} size="lg" />
              <p className="text-xs text-gray-500 mt-1">
                {summary.review_count} review{summary.review_count !== 1 ? 's' : ''}
              </p>
            </div>
          </>
        ) : (
          <p className="text-sm text-gray-500">No reviews yet. Be the first to review this product!</p>
        )}

        {/* Write review CTA */}
        {isActive('12.1') && user && role !== 'admin' && (
          <Link
            to={`/products/${productId}/review`}
            className="btn-primary text-xs px-4 py-2 ml-auto"
          >
            ✏️ Write a Review
          </Link>
        )}
        {isActive('12.1') && !user && (
          <Link
            to={`/login`}
            className="btn-secondary text-xs px-4 py-2 ml-auto"
          >
            Log in to Review
          </Link>
        )}
      </div>

      {/* Flag message */}
      {flagMsg && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-2 rounded-lg">
          {flagMsg}
        </div>
      )}

      {/* Reviews list */}
      {reviews.length === 0 ? (
        <p className="text-sm text-gray-500 text-center py-6">No reviews to display.</p>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => {
            const reviewer = r.author_name?.trim() || 'Verified buyer'
            const isOwn = user?.id === r.user_id

            return (
              <div key={r.review_id} className="border border-gray-200 rounded-xl p-4 space-y-2 bg-white">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-500 flex-shrink-0">
                      {reviewer.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-xs font-semibold text-gray-800">{reviewer}</span>
                    {isOwn && (
                      <span className="text-[10px] bg-hw-red text-white px-1.5 py-0.5 rounded font-bold">
                        You
                      </span>
                    )}
                    <StarDisplay rating={r.rating} />
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[10px] text-gray-400">
                      {new Date(r.created_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    {/* Flag button – any logged in non-admin user, not for own review */}
                    {isActive('13.1') && user && role !== 'admin' && !isOwn && (
                      <button
                        type="button"
                        onClick={() => handleFlag(r.review_id)}
                        disabled={flagging === r.review_id}
                        title="Flag this review"
                        className="text-[10px] text-gray-400 hover:text-amber-600 border border-gray-200 hover:border-amber-300 px-1.5 py-0.5 rounded transition-colors disabled:opacity-40"
                      >
                        {flagging === r.review_id ? '...' : '🚩 Flag'}
                      </button>
                    )}
                    {/* Edit button for own review */}
                    {isActive('12.1') && isOwn && (
                      <Link
                        to={`/products/${productId}/review`}
                        className="text-[10px] text-hw-red hover:underline font-medium"
                      >
                        Edit
                      </Link>
                    )}
                  </div>
                </div>
                {r.comment && (
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line pl-9">
                    {r.comment}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** Standalone page at /products/:id/reviews */
export default function ReviewsPage() {
  const { id: productId } = useParams<{ id: string }>()
  const [product, setProduct] = useState<ProductSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!productId) return
    setLoading(true)
    supabase
      .from('products')
      .select('product_id, product_name, series')
      .eq('product_id', productId)
      .single()
      .then(({ data, error: err }) => {
        if (err || !data) setError('Product not found')
        else setProduct(data as ProductSummary)
        setLoading(false)
      })
  }, [productId])

  if (loading) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">Loading...</p>
      </div>
    )
  }

  if (error || !product || !productId) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 font-semibold mb-3">{error ?? 'Product not found'}</p>
        <Link to="/products" className="btn-primary text-sm">← Back to Catalog</Link>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <nav className="text-xs text-gray-500 flex items-center gap-1.5 flex-wrap">
        <Link to="/products" className="hover:text-hw-red">Catalog</Link>
        <span>/</span>
        <Link to={`/products/${productId}`} className="hover:text-hw-red truncate max-w-xs">
          {product.product_name}
        </Link>
        <span>/</span>
        <span className="text-hw-dark font-medium">Reviews</span>
      </nav>

      <div className="card p-6">
        <h1 className="text-xl font-bold text-hw-dark mb-1">{product.product_name}</h1>
        {product.series && (
          <p className="text-xs font-semibold uppercase tracking-wider text-hw-red mb-4">
            {product.series}
          </p>
        )}
        <div className="border-t border-gray-100 pt-4">
          <ProductReviewsBlock productId={productId} />
        </div>
      </div>
    </div>
  )
}
