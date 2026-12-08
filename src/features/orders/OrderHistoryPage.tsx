/**
 * Deliverable 7.1 – Order History & Status Timeline
 * Sourced from Supabase `orders` and `order_items` tables.
 */
import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'

type OrderStatus = 'Pending' | 'Shipped' | 'Delivered' | 'Paid'

interface OrderItem {
  order_item_id: string
  product_id: string
  quantity: number
  unit_price: number
  product?: {
    product_name: string
    series: string | null
    product_images?: { image_url: string }[]
  }
}

interface BuyerOrder {
  order_id: string
  order_date: string
  delivery_address: string
  total_amount: number
  payment_method: 'COD' | 'SSLCOMMERZ'
  paid_at: string | null
  order_status: OrderStatus
  order_items?: OrderItem[]
}

const TIMELINE_STEPS: { key: OrderStatus; label: string; desc: string }[] = [
  { key: 'Pending', label: 'Order Confirmed', desc: 'Awaiting dealership dispatch' },
  { key: 'Shipped', label: 'Shipped', desc: 'Handed to courier' },
  { key: 'Delivered', label: 'Delivered', desc: 'Arrived at your doorstep' },
  { key: 'Paid', label: 'Cash Collected', desc: 'Paid on delivery' },
]

function getStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'Pending':
      return 0
    case 'Shipped':
      return 1
    case 'Delivered':
      return 2
    case 'Paid':
      return 3
    default:
      return 0
  }
}

export default function OrderHistoryPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<BuyerOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchMyOrders = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError(null)

    try {
      const { data, error: err } = await supabase
        .from('orders')
        .select(`
          order_id, order_date, delivery_address, total_amount, payment_method, order_status, paid_at,
          order_items(
            order_item_id, product_id, quantity, unit_price,
            product:products(
              product_name, series,
              product_images(image_url)
            )
          )
        `)
        .eq('user_id', user.id)
        .order('order_date', { ascending: false })

      if (err) throw err

      setOrders((data as unknown as BuyerOrder[]) ?? [])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load your orders.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchMyOrders()
  }, [fetchMyOrders])

  if (loading) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">Loading order history...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 font-semibold mb-2">{error}</p>
        <button onClick={fetchMyOrders} className="btn-secondary text-sm">
          Retry
        </button>
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="card text-center py-16 space-y-4 max-w-lg mx-auto">
        <span className="text-6xl">📦</span>
        <h1 className="text-2xl font-bold text-hw-dark">No orders placed yet</h1>
        <p className="text-gray-500 text-sm">
          When you place an order with Cash on Delivery, you can track its fulfillment
          timeline right here.
        </p>
        <div>
          <Link to="/products" className="btn-primary inline-block text-sm">
            Start Shopping
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-hw-dark">My Orders &amp; Tracking</h1>
        <span className="text-sm text-gray-500">
          {orders.length} {orders.length === 1 ? 'order' : 'orders'}
        </span>
      </div>

      <div className="space-y-6">
        {orders.map((order) => {
          const currentStep = getStepIndex(order.order_status)
          const isOnline = order.payment_method !== 'COD'

          return (
            <div key={order.order_id} className="card p-6 space-y-6">
              {/* Top Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 gap-2">
                <div>
                  <span className="text-xs text-gray-400 block">ORDER ID</span>
                  <span className="font-mono text-sm font-bold text-hw-dark">
                    #{order.order_id}
                  </span>
                  <span className="text-xs text-gray-500 block mt-0.5">
                    Placed on {new Date(order.order_date).toLocaleDateString()} at{' '}
                    {new Date(order.order_date).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-xs text-gray-400 block">
                      TOTAL ({isOnline ? 'ONLINE' : 'COD'})
                    </span>
                    <span className="text-xl font-extrabold text-hw-red">
                      ৳{Number(order.total_amount).toFixed(2)}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full ${order.order_status === 'Paid'
                        ? 'bg-green-100 text-green-800'
                        : order.order_status === 'Delivered'
                          ? 'bg-emerald-100 text-emerald-800'
                          : order.order_status === 'Shipped'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-yellow-100 text-yellow-800'
                      }`}
                  >
                    ● {order.order_status}
                  </span>
                </div>
              </div>

              {/* Status Timeline (7.1) */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-4">
                  Order Status Timeline
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 relative">
                  {TIMELINE_STEPS.map((step, idx) => {
                    const isPassed = idx <= currentStep
                    const isCurrent = idx === currentStep

                    return (
                      <div
                        key={step.key}
                        className={`flex flex-col p-3 rounded-xl border text-xs transition-all ${isCurrent
                            ? 'border-hw-red bg-red-50/40 shadow-sm'
                            : isPassed
                              ? 'border-green-300 bg-green-50/30'
                              : 'border-gray-200 bg-gray-50/50 opacity-60'
                          }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${isPassed
                                ? 'bg-green-600 text-white'
                                : 'bg-gray-300 text-gray-600'
                              }`}
                          >
                            {isPassed ? '✓' : idx + 1}
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] bg-hw-red text-white font-bold px-1.5 py-0.2 rounded-full">
                              Active
                            </span>
                          )}
                        </div>

                        <span
                          className={`font-bold ${isCurrent
                              ? 'text-hw-red'
                              : isPassed
                                ? 'text-gray-900'
                                : 'text-gray-500'
                            }`}
                        >
                          {step.key === 'Paid' && isOnline ? 'Completed' : step.label}
                        </span>
                        <span className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                          {step.key === 'Paid' && isOnline ? 'Paid online' : step.desc}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Items in this order */}
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Ordered Items
                </h3>

                <div className="divide-y divide-gray-100 bg-gray-50/50 rounded-xl p-3 border border-gray-100">
                  {order.order_items?.map((item) => {
                    const p = item.product
                    const imgUrl = p?.product_images?.[0]?.image_url

                    return (
                      <div
                        key={item.order_item_id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-white rounded border border-gray-200 flex items-center justify-center overflow-hidden flex-shrink-0">
                            {imgUrl ? (
                              <img
                                src={imgUrl}
                                alt={p?.product_name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-xl">🏎</span>
                            )}
                          </div>
                          <div>
                            <Link
                              to={`/products/${item.product_id}`}
                              className="font-bold text-hw-dark hover:underline block text-sm"
                            >
                              {p?.product_name || 'Hot Wheels Car'}
                            </Link>
                            <span className="text-gray-400 text-xs">
                              {p?.series || 'Series'} · Qty: {item.quantity}
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-bold text-sm text-hw-dark block">
                            ৳{(item.quantity * Number(item.unit_price)).toFixed(2)}
                          </span>
                          <span className="text-[11px] text-gray-400">
                            ৳{Number(item.unit_price).toFixed(2)} each
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Delivery Address */}
              <div className="text-xs text-gray-600 bg-gray-50 p-3 rounded-lg border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-gray-800">Delivery Address: </span>
                  <span className="text-gray-600">{order.delivery_address}</span>
                </div>
                <div className="flex-shrink-0">
                  <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">
                    Payment:{' '}
                    {!isOnline
                      ? 'COD'
                      : order.paid_at
                        ? 'Paid Online ✓'
                        : 'Online – awaiting payment'}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}