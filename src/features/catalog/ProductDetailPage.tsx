import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { isActive } from '../../config/sprints'
import { useAuth } from '../auth/AuthContext'
import { useWishlist } from '../wishlist/useWishlist'
import { useRestockAlert } from '../notifications/useRestockAlert'
import { ProductReviewsBlock } from '../reviews/ReviewsPage'

interface ProductDetail {
  product_id: string
  product_name: string
  series: string | null
  description: string | null
  price: number
  stock_quantity: number
  categories: { category_name: string } | null
  product_images: { image_id: string; image_url: string; sort_order: number }[]
}

interface RatingSummary {
  avg_rating: number | null
  review_count: number
}

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [product, setProduct] = useState<ProductDetail | null>(null)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [addingToCart, setAddingToCart] = useState(false)
  const [cartSuccess, setCartSuccess] = useState(false)
  const [ratingSummary, setRatingSummary] = useState<RatingSummary>({ avg_rating: null, review_count: 0 })

  const { user } = useAuth()
  const { isWishlisted, toggle: toggleWishlist, loading: wishlistLoading } = useWishlist(product?.product_id ?? '')
  const { isSubscribed: isAlertOn, toggle: toggleAlert, loading: alertLoading } = useRestockAlert(product?.product_id ?? '')

  useEffect(() => {
    async function loadProduct() {
      if (!id) return
      setLoading(true)
      setError(null)

      try {
        const { data, error: err } = await supabase
          .from('products')
          .select(`
            product_id, product_name, series, description, price, stock_quantity,
            categories(category_name),
            product_images(image_id, image_url, sort_order)
          `)
          .eq('product_id', id)
          .single()

        if (err) throw err
        if (!data) throw new Error('Product not found')

        // Cast via unknown to handle Supabase type inference
        const item = data as unknown as ProductDetail
        setProduct(item)

        // Default selected image
        if (item.product_images && item.product_images.length > 0) {
          const sorted = [...item.product_images].sort(
            (a, b) => a.sort_order - b.sort_order,
          )
          setSelectedImage(sorted[0].image_url)
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load product details')
      } finally {
        setLoading(false)
      }
    }

    loadProduct()
  }, [id])

  // Load rating summary for Sprint 4 (12.2)
  useEffect(() => {
    if (!id || !isActive('12.2')) return
    supabase
      .from('product_rating_summary')
      .select('avg_rating, review_count')
      .eq('product_id', id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setRatingSummary({
            avg_rating: data.avg_rating ?? null,
            review_count: data.review_count ?? 0,
          })
        }
      })
  }, [id])

  async function handleAddToCart() {
    if (!product || product.stock_quantity === 0) return
    setAddingToCart(true)

    // Check if user is logged in
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) {
      // Prompt user to sign in
      navigate('/login', { state: { from: { pathname: `/products/${product.product_id}` } } })
      return
    }

    try {
      // Find or create cart
      let { data: cart } = await supabase
        .from('carts')
        .select('cart_id')
        .eq('user_id', session.user.id)
        .maybeSingle()

      if (!cart) {
        const { data: newCart, error: cartErr } = await supabase
          .from('carts')
          .insert({ user_id: session.user.id })
          .select('cart_id')
          .single()
        if (cartErr) throw cartErr
        cart = newCart
      }

      // Upsert cart_items
      const { data: existingItem } = await supabase
        .from('cart_items')
        .select('cart_item_id, quantity')
        .eq('cart_id', cart.cart_id)
        .eq('product_id', product.product_id)
        .maybeSingle()

      if (existingItem) {
        const newQty = Math.min(
          product.stock_quantity,
          existingItem.quantity + quantity,
        )
        const { error: updateErr } = await supabase
          .from('cart_items')
          .update({ quantity: newQty })
          .eq('cart_item_id', existingItem.cart_item_id)
        if (updateErr) throw updateErr
      } else {
        const { error: insertErr } = await supabase
          .from('cart_items')
          .insert({
            cart_id: cart.cart_id,
            product_id: product.product_id,
            quantity: Math.min(product.stock_quantity, quantity),
          })
        if (insertErr) throw insertErr
      }

      setCartSuccess(true)
      setTimeout(() => setCartSuccess(false), 3000)
    } catch (e: unknown) {
      console.error('Failed to add to cart:', e)
    } finally {
      setAddingToCart(false)
    }
  }

  if (loading) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">Loading product details...</p>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 font-semibold mb-2">{error ?? 'Product not found'}</p>
        <Link to="/products" className="btn-primary inline-block text-sm">
          ← Back to Catalog
        </Link>
      </div>
    )
  }

  const inStock = product.stock_quantity > 0
  const images = product.product_images ?? []

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="text-xs text-gray-500 flex items-center gap-1.5 flex-wrap">
        <Link to="/" className="hover:text-hw-red">Home</Link>
        <span>/</span>
        <Link to="/products" className="hover:text-hw-red">Catalog</Link>
        {product.categories && (
          <>
            <span>/</span>
            <span>{product.categories.category_name}</span>
          </>
        )}
        <span>/</span>
        <span className="text-hw-dark font-medium truncate max-w-xs">{product.product_name}</span>
      </nav>

      {/* Main product view */}
      <div className="card grid grid-cols-1 md:grid-cols-2 gap-8 p-6">
        {/* Left: Gallery */}
        <div className="flex flex-col gap-4">
          <div className="bg-gray-100 rounded-xl aspect-square flex items-center justify-center overflow-hidden border border-gray-200">
            {selectedImage ? (
              <img
                src={selectedImage}
                alt={product.product_name}
                className="w-full h-full object-contain p-4"
              />
            ) : (
              <span className="text-8xl">🏎</span>
            )}
          </div>

          {/* Thumbnails */}
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {images.map((img) => (
                <button
                  key={img.image_id}
                  onClick={() => setSelectedImage(img.image_url)}
                  className={`w-16 h-16 rounded-lg border-2 overflow-hidden flex-shrink-0 transition-all ${
                    selectedImage === img.image_url
                      ? 'border-hw-red shadow-sm'
                      : 'border-gray-200 hover:border-gray-400 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.image_url}
                    alt="Thumbnail"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Info */}
        <div className="flex flex-col">
          {product.series && (
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-hw-red mb-1">
              {product.series}
            </span>
          )}

          <h1 className="text-2xl sm:text-3xl font-bold text-hw-dark mb-2">
            {product.product_name}
          </h1>

          {/* Rating preview – shows real data when Sprint 4 (12.2) is active */}
          <div className="flex items-center gap-2 mb-4">
            {isActive('12.2') ? (
              <>
                <div className="flex text-yellow-400 text-sm">
                  {[1,2,3,4,5].map((s) => (
                    <span key={s} className={s <= Math.round(ratingSummary.avg_rating ?? 0) ? 'text-yellow-400' : 'text-gray-300'}>★</span>
                  ))}
                </div>
                <span className="text-xs text-gray-500">
                  {ratingSummary.review_count > 0
                    ? `${ratingSummary.avg_rating?.toFixed(1)} (${ratingSummary.review_count} review${ratingSummary.review_count !== 1 ? 's' : ''})`
                    : 'No reviews yet'}
                </span>
                <span className="text-gray-300">·</span>
                <Link
                  to={`/products/${product.product_id}/reviews`}
                  className="text-xs text-hw-red hover:underline font-medium"
                >
                  Customer Reviews
                </Link>
              </>
            ) : (
              <>
                <div className="flex text-yellow-400 text-sm">{'★'.repeat(5)}</div>
                <span className="text-xs text-gray-500">5.0 (Ratings launch in Sprint 4)</span>
                <span className="text-gray-300">·</span>
                <Link
                  to={`/products/${product.product_id}/reviews`}
                  className="text-xs text-hw-red hover:underline font-medium"
                >
                  Customer Reviews
                </Link>
              </>
            )}
          </div>

          {/* Price & Stock */}
          <div className="flex items-baseline gap-4 mb-4">
            <span className="text-3xl font-extrabold text-hw-dark">
              ৳{product.price.toFixed(2)}
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                inStock
                  ? 'bg-green-100 text-green-700 border border-green-300'
                  : 'bg-red-100 text-red-600 border border-red-300'
              }`}
            >
              {inStock ? `In Stock (${product.stock_quantity} available)` : 'Sold Out'}
            </span>
          </div>

          {/* Category */}
          {product.categories && (
            <div className="text-xs text-gray-600 mb-4">
              <span className="font-semibold text-gray-800">Category: </span>
              {product.categories.category_name}
            </div>
          )}

          {/* Description */}
          <div className="border-t border-gray-100 pt-4 mb-6">
            <h2 className="text-sm font-semibold text-gray-800 mb-2">Description</h2>
            <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
              {product.description || 'No description provided for this Hot Wheels model.'}
            </p>
          </div>

          {/* Actions */}
          <div className="mt-auto space-y-3">
            {inStock && (
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-gray-700">Quantity:</span>
                <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-1 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold"
                  >
                    -
                  </button>
                  <span className="px-3 py-1 text-sm font-semibold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + 1))}
                    className="px-3 py-1 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-3 flex-wrap">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!inStock || addingToCart}
                className="btn-primary flex-1 py-3 text-center text-sm font-semibold flex items-center justify-center gap-2 min-w-[140px]"
              >
                {addingToCart ? (
                  'Adding...'
                ) : inStock ? (
                  <>
                    <span>🛒</span> Add to Cart
                  </>
                ) : (
                  'Out of Stock'
                )}
              </button>

              <Link
                to="/cart"
                className="btn-secondary px-4 py-3 text-sm font-semibold flex items-center"
              >
                Go to Cart
              </Link>

              {/* 8.1 Wishlist Toggle (Sprint 3) */}
              {isActive('8.1') && (
                <button
                  type="button"
                  disabled={wishlistLoading}
                  onClick={() => {
                    if (!user) {
                      navigate('/login', { state: { from: { pathname: `/products/${product.product_id}` } } })
                    } else {
                      toggleWishlist()
                    }
                  }}
                  className={`btn-secondary px-4 py-3 text-sm font-semibold flex items-center gap-1.5 transition-colors ${
                    isWishlisted ? 'text-hw-red border-hw-red bg-red-50/50' : 'text-gray-700'
                  }`}
                  title={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                >
                  <span>{isWishlisted ? '❤️' : '🤍'}</span>
                  <span>{isWishlisted ? 'Wishlisted' : 'Wishlist'}</span>
                </button>
              )}

              {/* 9.1 Restock Alert Toggle for Out-of-Stock Products (Sprint 3) */}
              {isActive('9.1') && !inStock && (
                <button
                  type="button"
                  disabled={alertLoading}
                  onClick={() => {
                    if (!user) {
                      navigate('/login', { state: { from: { pathname: `/products/${product.product_id}` } } })
                    } else {
                      toggleAlert()
                    }
                  }}
                  className={`btn-secondary px-4 py-3 text-sm font-semibold flex items-center gap-1.5 transition-colors ${
                    isAlertOn ? 'text-amber-800 border-amber-300 bg-amber-50' : 'text-gray-700'
                  }`}
                  title={isAlertOn ? 'Cancel restock notification' : 'Notify me when back in stock'}
                >
                  <span>{isAlertOn ? '🔔' : '🔕'}</span>
                  <span>{isAlertOn ? 'Alert On' : 'Notify Me'}</span>
                </button>
              )}
            </div>

            {cartSuccess && (
              <div className="p-2.5 rounded-lg bg-green-50 border border-green-200 text-green-700 text-xs text-center font-medium">
                ✓ Added to cart!
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Sprint 4: Reviews section (12.2) ── */}
      {isActive('12.2') && (
        <div className="card p-6">
          <h2 className="text-base font-bold text-hw-dark mb-4">Customer Reviews</h2>
          <ProductReviewsBlock productId={product.product_id} />
        </div>
      )}
    </div>
  )
}
