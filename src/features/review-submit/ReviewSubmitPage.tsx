/**
 * Deliverable 12.1 – Verified Buyer Star Rating & Review Submission
 * A buyer who has a Delivered order containing this product can submit
 * or edit their review. One review per buyer per product.
 * The verified-purchase check runs server-side via submit_review().
 */
import { useEffect, useState, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'

interface ProductInfo {
  product_id: string
  product_name: string
  series: string | null
  product_images: { image_url: string; sort_order: number }[]
}

interface ExistingReview {
  review_id: string
  rating: number
  comment: string | null
  created_at: string
}

function StarRating({
  value,
  onChange,
  readonly = false,
}: {
  value: number
  onChange?: (v: number) => void
  readonly?: boolean
}) {
  const [hover, setHover] = useState(0)
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => !readonly && onChange?.(star)}
          onMouseEnter={() => !readonly && setHover(star)}
          onMouseLeave={() => !readonly && setHover(0)}
          className={`text-2xl transition-transform ${readonly ? 'cursor-default' : 'cursor-pointer hover:scale-110'}`}
          aria-label={`${star} star${star !== 1 ? 's' : ''}`}
          disabled={readonly}
        >
          <span className={(hover || value) >= star ? 'text-yellow-400' : 'text-gray-300'}>★</span>
        </button>
      ))}
    </div>
  )
}

export default function ReviewSubmitPage() {
  const { id: productId } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [product, setProduct] = useState<ProductInfo | null>(null)
  const [existing, setExisting] = useState<ExistingReview | null>(null)
  const [loadingPage, setLoadingPage] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)

  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState(false)

  const load = useCallback(async () => {
    if (!productId || !user) return
    setLoadingPage(true)
    setPageError(null)
    try {
      // Load product info
      const { data: prod, error: prodErr } = await supabase
        .from('products')
        .select('product_id, product_name, series, product_images(image_url, sort_order)')
        .eq('product_id', productId)
        .single()

      if (prodErr || !prod) throw new Error('Product not found')
      setProduct(prod as unknown as ProductInfo)

      // Load existing review (bypasses RLS using our own user context)
      const { data: rev } = await supabase
        .from('reviews')
        .select('review_id, rating, comment, created_at')
        .eq('product_id', productId)
        .eq('user_id', user.id)
        .maybeSingle()

      if (rev) {
        setExisting(rev as ExistingReview)
        setRating(rev.rating)
        setComment(rev.comment ?? '')
      }
    } catch (e: unknown) {
      setPageError(e instanceof Error ? e.message : 'Failed to load page')
    } finally {
      setLoadingPage(false)
    }
  }, [productId, user])

  useEffect(() => {
    load()
  }, [load])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (rating === 0) {
      setSubmitError('Please select a star rating.')
      return
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      const { data, error } = await supabase.rpc('submit_review', {
        p_product_id: productId,
        p_rating: rating,
        p_comment: comment.trim() || null,
      })
      if (error) throw error
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- RPC returns JSON
      const result = data as any
      if (!result?.ok) {
        throw new Error(result?.error ?? 'Failed to submit review')
      }
      setSubmitSuccess(true)
      setExisting({
        review_id: result.review_id,
        rating,
        comment: comment.trim() || null,
        created_at: existing?.created_at ?? new Date().toISOString(),
      })
    } catch (e: unknown) {
      setSubmitError(e instanceof Error ? e.message : 'Could not submit review')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingPage) {
    return (
      <div className="card max-w-lg mx-auto text-center py-12">
        <p className="text-gray-500">Loading...</p>
      </div>
    )
  }

  if (pageError || !product) {
    return (
      <div className="card max-w-lg mx-auto text-center py-12">
        <p className="text-red-600 font-semibold mb-3">{pageError ?? 'Product not found'}</p>
        <Link to="/products" className="btn-primary text-sm">← Back to Catalog</Link>
      </div>
    )
  }

  const coverImg = [...(product.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.image_url

  return (
    <div className="max-w-lg mx-auto space-y-5">
      {/* Breadcrumb */}
      <nav className="text-xs text-gray-500 flex items-center gap-1.5">
        <Link to="/products" className="hover:text-hw-red">Catalog</Link>
        <span>/</span>
        <Link to={`/products/${product.product_id}`} className="hover:text-hw-red truncate max-w-xs">
          {product.product_name}
        </Link>
        <span>/</span>
        <span className="text-hw-dark font-medium">{existing ? 'Edit Review' : 'Write a Review'}</span>
      </nav>

      {/* Product mini card */}
      <div className="card p-4 flex items-center gap-4">
        <div className="w-14 h-14 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden flex-shrink-0">
          {coverImg ? (
            <img src={coverImg} alt={product.product_name} className="w-full h-full object-contain p-1" />
          ) : (
            <span className="text-2xl">🏎</span>
          )}
        </div>
        <div className="min-w-0">
          {product.series && (
            <p className="text-[10px] font-bold uppercase tracking-wider text-hw-red">{product.series}</p>
          )}
          <p className="font-semibold text-hw-dark text-sm truncate">{product.product_name}</p>
        </div>
      </div>

      {/* Success banner */}
      {submitSuccess && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center space-y-2">
          <p className="text-green-700 font-semibold text-sm">
            ✓ Your review has been {existing?.created_at && !submitSuccess ? 'updated' : 'submitted'}!
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to={`/products/${product.product_id}/reviews`}
              className="btn-secondary text-xs px-3 py-1.5"
            >
              View All Reviews
            </Link>
            <Link to={`/products/${product.product_id}`} className="btn-primary text-xs px-3 py-1.5">
              Back to Product
            </Link>
          </div>
        </div>
      )}

      {/* Review form */}
      <div className="card p-6">
        <h1 className="text-lg font-bold text-hw-dark mb-1">
          {existing ? 'Edit Your Review' : 'Write a Review'}
        </h1>
        {existing && !submitSuccess && (
          <p className="text-xs text-gray-500 mb-4">
            You already reviewed this product. Update your rating or comment below.
          </p>
        )}
        {!existing && !submitSuccess && (
          <p className="text-xs text-gray-500 mb-4">
            Only buyers with a completed order (Delivered or Paid) containing this product may leave a review.
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Star rating */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-2">
              Your Rating <span className="text-red-500">*</span>
            </label>
            <StarRating value={rating} onChange={setRating} />
            {rating > 0 && (
              <p className="text-xs text-gray-500 mt-1">
                {['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'][rating]}
              </p>
            )}
          </div>

          {/* Comment */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Your Review <span className="text-gray-400">(optional)</span>
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="Share your experience with this Hot Wheels model..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red/40 resize-none"
            />
            <p className="text-right text-[10px] text-gray-400 mt-0.5">{comment.length}/1000</p>
          </div>

          {submitError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
              {submitError}
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting || rating === 0}
              className="btn-primary text-sm px-5 py-2.5 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : existing ? 'Update Review' : 'Submit Review'}
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="btn-secondary text-sm px-4 py-2.5"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>

      {/* Link to all reviews */}
      <div className="text-center">
        <Link
          to={`/products/${product.product_id}/reviews`}
          className="text-xs text-hw-red hover:underline font-medium"
        >
          View all reviews for this product →
        </Link>
      </div>
    </div>
  )
}
