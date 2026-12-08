/**
 * Deliverable 5.1 – Delivery Information & COD Checkout Form
 * Deliverable 5.2 – Order Placement & Inventory Deduction
 */
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import {
  getPaymentStrategies,
  getStrategy,
  DEFAULT_STRATEGY_ID,
} from './payment/paymentStrategies'

interface CartItemRow {
  cart_item_id: string
  product_id: string
  quantity: number
  product: {
    product_id: string
    product_name: string
    series: string | null
    price: number
    stock_quantity: number
  }
}

export default function CheckoutPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const [items, setItems] = useState<CartItemRow[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Delivery info
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [selectedId, setSelectedId] = useState(DEFAULT_STRATEGY_ID)

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '')
      setPhone(profile.phone || '')
      setDeliveryAddress(profile.address || '')
    }
  }, [profile])

  useEffect(() => {
    async function loadCartForCheckout() {
      if (!user) return
      setLoading(true)
      setError(null)

      try {
        const { data: cart } = await supabase
          .from('carts')
          .select('cart_id')
          .eq('user_id', user.id)
          .maybeSingle()

        if (!cart) {
          navigate('/cart')
          return
        }

        const { data, error: itemsErr } = await supabase
          .from('cart_items')
          .select(`
            cart_item_id, product_id, quantity,
            product:products(product_id, product_name, series, price, stock_quantity)
          `)
          .eq('cart_id', cart.cart_id)

        if (itemsErr) throw itemsErr

        const cartItems = (data as unknown as CartItemRow[]) ?? []
        if (cartItems.length === 0) {
          navigate('/cart')
          return
        }

        // Validate stock
        const hasViolations = cartItems.some(
          (item) => item.quantity > item.product.stock_quantity,
        )
        if (hasViolations) {
          alert('Some items in your cart exceed stock. Returning to cart.')
          navigate('/cart')
          return
        }

        setItems(cartItems)
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load checkout details')
      } finally {
        setLoading(false)
      }
    }

    loadCartForCheckout()
  }, [user, navigate])

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.product.price) * item.quantity,
    0,
  )

  async function handlePlaceOrder(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setError(null)

    if (!deliveryAddress.trim()) {
      setError('Please provide a complete delivery address.')
      return
    }
    if (!phone.trim()) {
      setError('Please provide a valid contact phone number.')
      return
    }

    setSubmitting(true)

    try {
      // 1 + 2. Re-check live stock and deduct it. Deductions are handled via the
      // reserve_stock RPC (SECURITY DEFINER) to safely update stock under RLS.
      // Anything already deducted is restored on failure.
      const deducted: { product_id: string; qty: number }[] = []
      let placedOrder: {
        order_id: string
        total_amount: number
        delivery_address: string
        order_date: string
      } | null = null

      const restoreStock = async () => {
        for (const d of deducted) {
          await supabase.rpc('restore_stock', {
            p_product_id: d.product_id,
            p_qty: d.qty,
          })
        }
      }

      try {
        for (const item of items) {
          const { data: prodData, error: prodErr } = await supabase
            .from('products')
            .select('stock_quantity, product_name')
            .eq('product_id', item.product_id)
            .single()

          if (prodErr || !prodData) {
            throw new Error(`Product ${item.product.product_name} is no longer available.`)
          }
          if (prodData.stock_quantity < item.quantity) {
            throw new Error(
              `Insufficient stock for ${prodData.product_name}. Only ${prodData.stock_quantity} left.`,
            )
          }

          const { data: ok, error: deductErr } = await supabase.rpc('reserve_stock', {
            p_product_id: item.product_id,
            p_qty: item.quantity,
          })

          if (deductErr) throw deductErr
          if (!ok) {
            throw new Error(
              `Could not reserve stock for ${prodData.product_name}. Please review your cart and try again.`,
            )
          }
          deducted.push({ product_id: item.product_id, qty: item.quantity })
        }

        // 3. Process payment strategy & insert order
        const formattedAddress = `${fullName ? fullName.trim() + ' - ' : ''}${deliveryAddress.trim()} (Phone: ${phone.trim()})${notes.trim() ? ' [Notes: ' + notes.trim() + ']' : ''}`
        const result = await getStrategy(selectedId).pay({
          userId: user.id,
          totalAmount: subtotal,
          deliveryAddress: formattedAddress,
        })

        const { data: order, error: orderErr } = await supabase
          .from('orders')
          .insert({
            user_id: user.id,
            delivery_address: formattedAddress,
            total_amount: subtotal,
            payment_method: result.paymentMethod,
            order_status: result.orderStatus,
          })
          .select('order_id, total_amount, delivery_address, order_date')
          .single()

        if (orderErr) throw orderErr

        // 4. Insert order items
        const orderItemsPayload = items.map((item) => ({
          order_id: order.order_id,
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.product.price,
        }))

        const { error: oiErr } = await supabase
          .from('order_items')
          .insert(orderItemsPayload)

        if (oiErr) {
          // Best effort: remove the half-created order so admin never sees an empty one
          await supabase.from('orders').delete().eq('order_id', order.order_id)
          throw oiErr
        }

        placedOrder = order
      } catch (inner) {
        await restoreStock()
        throw inner
      }

      const order = placedOrder
      if (!order) throw new Error('Failed to place order.')

      // 5. Clear buyer's cart items
      const { data: cart } = await supabase
        .from('carts')
        .select('cart_id')
        .eq('user_id', user.id)
        .maybeSingle()

      if (cart) {
        await supabase
          .from('cart_items')
          .delete()
          .eq('cart_id', cart.cart_id)
      }

      // 6. Update profile phone/address if empty
      if (!profile?.phone || !profile?.address) {
        await supabase
          .from('profiles')
          .update({
            phone: phone.trim(),
            address: deliveryAddress.trim(),
            full_name: fullName.trim() || profile?.full_name,
          })
          .eq('id', user.id)
      }
      // 7a. Online methods: send the customer to the payment gateway
      const strategy = getStrategy(selectedId)
      if (strategy.startOnlinePayment) {
        try {
          window.location.href = await strategy.startOnlinePayment(order.order_id)
        } catch {
          navigate('/orders?payment=failed', { replace: true })
        }
        return
      }
      // 7. Navigate to Order Success Page
      navigate('/checkout/success', {
        replace: true,
        state: {
          orderId: order.order_id,
          totalAmount: order.total_amount,
          deliveryAddress: order.delivery_address,
          orderDate: order.order_date,
          itemCount: items.length,
        },
      })
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to place order.')
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">Preparing checkout...</p>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-2">
        <Link to="/cart" className="text-sm text-gray-500 hover:text-hw-red">
          ← Back to Cart
        </Link>
        <span className="text-gray-300">/</span>
        <h1 className="text-2xl font-bold text-hw-dark">Checkout</h1>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-300 rounded-xl p-4 text-red-700 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Form: Delivery Information (5.1) */}
        <div className="md:col-span-2 space-y-6">
          <div className="card p-6 space-y-4">
            <h2 className="text-lg font-bold text-hw-dark flex items-center gap-2">
              <span>📍</span> 1. Delivery Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Recipient Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Tanvir Ahmed"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Contact Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +880 1712 345678"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Complete Delivery Address in Bangladesh *
              </label>
              <textarea
                required
                rows={3}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="House/Apartment, Road, Area, City, District..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Delivery Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Call before arrival, leave with security"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
              />
            </div>
          </div>

          {/* Payment Method Notice */}
          <div className="card p-6 space-y-3 bg-gradient-to-r from-amber-50/50 to-orange-50/30 border border-amber-200">
            <h2 className="text-lg font-bold text-hw-dark flex items-center gap-2">
              <span>💵</span> 2. Payment Method
            </h2>

            {getPaymentStrategies().map((strategy) => (
              <div
                key={strategy.id}
                className="flex items-center gap-3 p-3 bg-white rounded-lg border border-amber-300"
              >
                <input
                  type="radio"
                  id={`payment-${strategy.id}`}
                  name="payment_method"
                  value={strategy.id}
                  checked={selectedId === strategy.id}
                  onChange={() => setSelectedId(strategy.id)}
                  className="w-4 h-4 text-hw-red focus:ring-hw-red"
                />
                <label htmlFor={`payment-${strategy.id}`} className="flex-1 cursor-pointer">
                  <span className="font-bold text-sm block text-hw-dark">
                    {strategy.label}
                  </span>
                  <span className="text-xs text-gray-500">
                    {strategy.description}
                  </span>
                </label>
                <span className="text-xl">🤝</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Sidebar: Order Review & Placement (5.2) */}
        <div className="space-y-4">
          <div className="card p-6 space-y-4">
            <h2 className="text-lg font-bold text-hw-dark border-b pb-3">Items in Order</h2>

            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={item.cart_item_id}
                  className="flex justify-between items-start text-xs border-b border-gray-100 pb-2"
                >
                  <div className="flex-1 pr-2">
                    <p className="font-semibold text-hw-dark">{item.product.product_name}</p>
                    <p className="text-gray-500">
                      Qty: {item.quantity} × ৳{Number(item.product.price).toFixed(2)}
                    </p>
                  </div>
                  <span className="font-bold text-hw-dark">
                    ৳{(Number(item.product.price) * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-xs border-t pt-3">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span className="font-semibold text-hw-dark">৳{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span className="text-green-700 font-semibold">FREE</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Payment</span>
                <span className="font-semibold">{getStrategy(selectedId).label}</span>
              </div>
            </div>

            <div className="border-t pt-3 flex justify-between items-baseline">
              <span className="font-bold text-sm text-hw-dark">Total Amount</span>
              <span className="text-2xl font-extrabold text-hw-red">
                ৳{subtotal.toFixed(2)}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3 text-center text-sm font-bold block disabled:opacity-50"
            >
              {submitting
                ? 'Placing Order...'
                : selectedId === 'cod'
                  ? 'Confirm & Place COD Order'
                  : 'Place Order & Pay Online'}
            </button>

            <p className="text-[11px] text-gray-400 text-center">
              {selectedId === 'cod'
                ? 'By confirming, you agree to receive the order and pay cash upon delivery.'
                : 'You will be redirected to the secure payment page (test mode).'}
            </p>
          </div>
        </div>
      </form>
    </div>
  )
}