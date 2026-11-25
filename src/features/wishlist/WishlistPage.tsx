/**
 * Deliverable 8.1 – Wishlist Add/Remove & Dedicated View
 * Deliverable 8.2 – Quick Move-to-Cart from Wishlist
 */
import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'

interface WishlistProduct {
  product_id: string
  product_name: string
  series: string | null
  price: number
  stock_quantity: number
  product_images: { image_url: string; sort_order: number }[]
}

interface WishlistItemRow {
  wishlist_item_id: string
  product_id: string
  added_at: string
  product: WishlistProduct
}

export default function WishlistPage() {
  const { user } = useAuth()

  const [items, setItems] = useState<WishlistItemRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toastId, setToastId] = useState<string | null>(null)

  const fetchWishlist = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError(null)

    try {
      // Find or create user's wishlist
      let { data: wishlist, error: wErr } = await supabase
        .from('wishlists')
        .select('wishlist_id')
        .eq('user_id', user.id)
        .maybeSingle()

      if (wErr) throw wErr

      if (!wishlist) {
        const { data: created, error: cErr } = await supabase
          .from('wishlists')
          .insert({ user_id: user.id })
          .select('wishlist_id')
          .single()
        if (cErr) throw cErr
        wishlist = created
      }

      const { data, error: iErr } = await supabase
        .from('wishlist_items')
        .select(`
          wishlist_item_id, product_id, added_at,
          product:products(
            product_id, product_name, series, price, stock_quantity,
            product_images(image_url, sort_order)
          )
        `)
        .eq('wishlist_id', wishlist!.wishlist_id)
        .order('added_at', { ascending: false })

      if (iErr) throw iErr
      setItems((data as unknown as WishlistItemRow[]) ?? [])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load wishlist')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchWishlist()
  }, [fetchWishlist])

  async function handleRemove(productId: string, itemId: string) {
    setBusyId(itemId)
    try {
      const { error } = await supabase.rpc('remove_from_wishlist', {
        p_product_id: productId,
      })
      if (error) throw error
      setItems((prev) => prev.filter((i) => i.wishlist_item_id !== itemId))
    } catch (e: unknown) {
      alert(`Could not remove: ${e instanceof Error ? e.message : 'Error'}`)
    } finally {
      setBusyId(null)
    }
  }

  async function handleMoveToCart(productId: string, itemId: string) {
    setBusyId(itemId)
    try {
      const { error } = await supabase.rpc('move_wishlist_to_cart', {
        p_product_id: productId,
      })
      if (error) throw error
      setItems((prev) => prev.filter((i) => i.wishlist_item_id !== itemId))
      setToastId(productId)
      setTimeout(() => setToastId(null), 3000)
    } catch (e: unknown) {
      alert(`Could not move to cart: ${e instanceof Error ? e.message : 'Error'}`)
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">Loading your wishlist...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 font-semibold mb-2">{error}</p>
        <button onClick={fetchWishlist} className="btn-secondary text-sm">
          Retry
        </button>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="card text-center py-16 space-y-4">
        <span className="text-6xl">💔</span>
        <h1 className="text-2xl font-bold text-hw-dark">Your wishlist is empty</h1>
        <p className="text-gray-500 text-sm max-w-sm mx-auto">
          Save your favourite Hot Wheels models here and come back to them anytime.
        </p>
        <div>
          <Link to="/products" className="btn-primary inline-block text-sm">
            Browse Catalog
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-hw-dark">My Wishlist</h1>
        <span className="text-sm text-gray-500">
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* Moved-to-cart toast */}
      {toastId && (
        <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm text-center font-medium">
          ✓ Moved to cart!
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const p = item.product
          const inStock = p.stock_quantity > 0
          const isBusy = busyId === item.wishlist_item_id
          const imgs = [...(p.product_images ?? [])].sort(
            (a, b) => a.sort_order - b.sort_order,
          )
          const imgUrl = imgs[0]?.image_url

          return (
            <div
              key={item.wishlist_item_id}
              className="card flex flex-col sm:flex-row gap-4 p-4"
            >
              {/* Thumbnail */}
              <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0 mx-auto sm:mx-0">
                {imgUrl ? (
                  <img
                    src={imgUrl}
                    alt={p.product_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-3xl">🏎</span>
                )}
              </div>

              {/* Info */}
              <div className="flex-1">
                {p.series && (
                  <span className="text-xs font-semibold text-hw-red uppercase">
                    {p.series}
                  </span>
                )}
                <Link
                  to={`/products/${p.product_id}`}
                  className="text-base font-bold text-hw-dark hover:underline block leading-tight"
                >
                  {p.product_name}
                </Link>
                <div className="text-sm font-semibold text-hw-dark mt-1">
                  ৳{Number(p.price).toFixed(2)}
                </div>
                <div className="mt-1">
                  {inStock ? (
                    <span className="text-xs text-green-700 font-medium bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                      In Stock ({p.stock_quantity})
                    </span>
                  ) : (
                    <span className="text-xs text-red-600 font-medium bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                      Out of Stock
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex sm:flex-col items-center sm:items-end gap-2 border-t sm:border-t-0 pt-3 sm:pt-0">
                {/* 8.2 Move to Cart */}
                <button
                  type="button"
                  disabled={!inStock || isBusy}
                  onClick={() => handleMoveToCart(p.product_id, item.wishlist_item_id)}
                  className="btn-primary text-xs px-3 py-1.5 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  title={!inStock ? 'Product is out of stock' : 'Move to cart'}
                >
                  🛒 Move to Cart
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleRemove(p.product_id, item.wishlist_item_id)}
                  className="text-gray-400 hover:text-red-600 p-1 text-sm disabled:opacity-40"
                  title="Remove from wishlist"
                >
                  🗑 Remove
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
