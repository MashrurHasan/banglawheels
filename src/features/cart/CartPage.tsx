/**
 * Deliverable 4.1 – Persistent Cart Management
 * Deliverable 4.2 – Inventory Stock Validation Guard
 */
import { useEffect, useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'

interface CartItemRow {
  cart_item_id: string
  cart_id: string
  product_id: string
  quantity: number
  product: {
    product_id: string
    product_name: string
    series: string | null
    price: number
    stock_quantity: number
    product_images: { image_url: string }[]
  }
}

export default function CartPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [items, setItems] = useState<CartItemRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const fetchCart = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError(null)

    try {
      // Find or create user cart
      const { data: existingCart, error: cartErr } = await supabase
        .from('carts')
        .select('cart_id')
        .eq('user_id', user.id)
        .maybeSingle()

      if (cartErr) throw cartErr

      let cartId = existingCart?.cart_id as string | undefined

      if (!cartId) {
        const { data: newCart, error: createErr } = await supabase
          .from('carts')
          .insert({ user_id: user.id })
          .select('cart_id')
          .single()
        if (createErr) throw createErr
        cartId = newCart.cart_id as string
      }

      // Fetch items joined with product and product_images
      const { data, error: itemsErr } = await supabase
        .from('cart_items')
        .select(`
          cart_item_id, cart_id, product_id, quantity,
          product:products(
            product_id, product_name, series, price, stock_quantity,
            product_images(image_url)
          )
        `)
        .eq('cart_id', cartId)

      if (itemsErr) throw itemsErr

      // Type cast via unknown
      setItems((data as unknown as CartItemRow[]) ?? [])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load cart items')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchCart()
  }, [fetchCart])

  async function updateQuantity(itemId: string, newQty: number) {
    if (newQty <= 0) {
      removeItem(itemId)
      return
    }

    setUpdatingId(itemId)
    try {
      const { error: err } = await supabase
        .from('cart_items')
        .update({ quantity: newQty })
        .eq('cart_item_id', itemId)

      if (err) throw err

      setItems((prev) =>
        prev.map((item) =>
          item.cart_item_id === itemId ? { ...item, quantity: newQty } : item,
        ),
      )
    } catch (e: unknown) {
      alert(`Could not update quantity: ${e instanceof Error ? e.message : 'Error'}`)
    } finally {
      setUpdatingId(null)
    }
  }

  async function removeItem(itemId: string) {
    setUpdatingId(itemId)
    try {
      const { error: err } = await supabase
        .from('cart_items')
        .delete()
        .eq('cart_item_id', itemId)

      if (err) throw err

      setItems((prev) => prev.filter((item) => item.cart_item_id !== itemId))
    } catch (e: unknown) {
      alert(`Could not remove item: ${e instanceof Error ? e.message : 'Error'}`)
    } finally {
      setUpdatingId(null)
    }
  }

  // Auto-clamp all invalid items to available stock
  async function clampInvalidStock() {
    for (const item of items) {
      if (item.quantity > item.product.stock_quantity) {
        if (item.product.stock_quantity === 0) {
          await removeItem(item.cart_item_id)
        } else {
          await updateQuantity(item.cart_item_id, item.product.stock_quantity)
        }
      }
    }
    await fetchCart()
  }

  // 4.2 Guard: check if any item exceeds available stock
  const hasStockViolation = items.some(
    (item) => item.quantity > item.product.stock_quantity,
  )

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.product.price) * item.quantity,
    0,
  )

  if (loading) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">Loading your cart...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 font-semibold mb-2">{error}</p>
        <button onClick={fetchCart} className="btn-secondary text-sm">
          Retry
        </button>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="card text-center py-16 space-y-4">
        <span className="text-6xl">🛒</span>
        <h1 className="text-2xl font-bold text-hw-dark">Your cart is empty</h1>
        <p className="text-gray-500 text-sm max-w-sm mx-auto">
          Explore our collection of mainline, premium, and exclusive Hot Wheels cars.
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
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-hw-dark">Shopping Cart</h1>
        <span className="text-sm text-gray-500">
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* 4.2 Inventory Stock Guard Alert */}
      {hasStockViolation && (
        <div className="bg-red-50 border border-red-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-red-800">
          <div>
            <div className="font-bold text-sm flex items-center gap-1.5">
              <span>⚠️</span> Inventory Guard Warning
            </div>
            <p className="text-xs text-red-700 mt-0.5">
              Some items in your cart exceed available stock. Adjust your quantities
              or remove out-of-stock models to continue to checkout.
            </p>
          </div>
          <button
            type="button"
            onClick={clampInvalidStock}
            className="btn-secondary text-xs px-3 py-1.5 whitespace-nowrap self-start sm:self-center"
          >
            Adjust to Available Stock
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Cart Item List */}
        <div className="lg:col-span-2 space-y-3">
          {items.map((item) => {
            const p = item.product
            const imgUrl = p.product_images?.[0]?.image_url
            const isExceeded = item.quantity > p.stock_quantity
            const isSoldOut = p.stock_quantity === 0
            const isBusy = updatingId === item.cart_item_id

            return (
              <div
                key={item.cart_item_id}
                className={`card flex flex-col sm:flex-row gap-4 p-4 transition-all ${
                  isExceeded
                    ? 'border-red-300 bg-red-50/20 shadow-red-50'
                    : 'border-gray-200'
                }`}
              >
                {/* Product thumbnail */}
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

                {/* Details */}
                <div className="flex-1 flex flex-col justify-between">
                  <div>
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
                    <div className="text-xs text-gray-500 mt-0.5">
                      Price: ৳{Number(p.price).toFixed(2)} each
                    </div>
                  </div>

                  {/* Stock validation badge (4.2) */}
                  {isSoldOut ? (
                    <div className="mt-2 text-xs font-bold text-red-600 bg-red-100/80 px-2 py-0.5 rounded inline-block w-fit">
                      Sold out — please remove to checkout
                    </div>
                  ) : isExceeded ? (
                    <div className="mt-2 text-xs font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded inline-block w-fit">
                      Only {p.stock_quantity} left in stock (you requested {item.quantity})
                    </div>
                  ) : (
                    <div className="mt-2 text-xs text-green-700 font-medium">
                      ✓ In stock ({p.stock_quantity} available)
                    </div>
                  )}
                </div>

                {/* Quantity & Price Controls */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-3 sm:pt-0">
                  <div className="font-extrabold text-hw-dark text-base">
                    ৳{(Number(p.price) * item.quantity).toFixed(2)}
                  </div>

                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateQuantity(item.cart_item_id, item.quantity - 1)}
                        className="px-2.5 py-1 text-sm bg-gray-50 hover:bg-gray-100 font-bold disabled:opacity-40"
                      >
                        -
                      </button>
                      <span className="px-3 py-1 text-xs font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        disabled={isBusy || item.quantity >= p.stock_quantity}
                        onClick={() => updateQuantity(item.cart_item_id, item.quantity + 1)}
                        className="px-2.5 py-1 text-sm bg-gray-50 hover:bg-gray-100 font-bold disabled:opacity-40"
                        title={
                          item.quantity >= p.stock_quantity
                            ? 'Maximum available stock reached'
                            : 'Increase'
                        }
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => removeItem(item.cart_item_id)}
                      className="text-gray-400 hover:text-red-600 p-1 text-sm"
                      title="Remove item"
                    >
                      🗑
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Order Summary Sidebar */}
        <div className="card p-6 space-y-4">
          <h2 className="text-lg font-bold text-hw-dark border-b pb-3">Order Summary</h2>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span className="font-semibold text-hw-dark">৳{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Shipping</span>
              <span className="text-green-700 font-medium">Free (Standard)</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Payment Method</span>
              <span className="font-semibold text-hw-dark">Cash on Delivery</span>
            </div>
          </div>

          <div className="border-t pt-3 flex justify-between items-baseline">
            <span className="font-bold text-base text-hw-dark">Total</span>
            <span className="text-2xl font-extrabold text-hw-red">
              ৳{subtotal.toFixed(2)}
            </span>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
            <strong>Cash on Delivery:</strong> Pay in cash directly to the courier upon receiving your package.
          </div>

          <button
            type="button"
            disabled={hasStockViolation}
            onClick={() => navigate('/checkout')}
            className="btn-primary w-full py-3 text-center text-sm font-bold block disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {hasStockViolation
              ? 'Fix Stock Errors to Checkout'
              : 'Proceed to Checkout →'}
          </button>

          <Link
            to="/products"
            className="block text-center text-xs text-gray-500 hover:text-hw-dark hover:underline pt-1"
          >
            ← Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  )
}
