/**
 * Deliverable 6.1 – Admin Order Dashboard & Filter by Status
 * Deliverable 6.2 – Order Status Transition & Invoice Slip
 */
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../../lib/supabase'

type OrderStatus = 'Pending' | 'Shipped' | 'Delivered' | 'Paid'

interface OrderItem {
  order_item_id: string
  product_id: string
  quantity: number
  unit_price: number
  product?: {
    product_name: string
    series: string | null
  }
}

interface AdminOrder {
  order_id: string
  user_id: string
  order_date: string
  delivery_address: string
  total_amount: number
  payment_method: 'COD'
  order_status: OrderStatus
  order_items?: OrderItem[]
  profile?: {
    full_name: string | null
    phone: string | null
  }
}

// Only forward, one-step transitions are allowed (Paid is terminal)
const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  Pending: 'Shipped',
  Shipped: 'Delivered',
  Delivered: 'Paid',
  Paid: null,
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  // Invoice Slip Modal
  const [selectedInvoice, setSelectedInvoice] = useState<AdminOrder | null>(null)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const { data, error: err } = await supabase
        .from('orders')
        .select(`
          order_id, user_id, order_date, delivery_address, total_amount, payment_method, order_status,
          order_items(
            order_item_id, product_id, quantity, unit_price,
            product:products(product_name, series)
          )
        `)
        .order('order_date', { ascending: false })

      if (err) throw err

      // Cast via unknown
      setOrders((data as unknown as AdminOrder[]) ?? [])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to fetch dealership orders.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  // Deliverable 6.2: Order Status Transition
  // Domain rules: Pending -> Shipped -> Delivered -> Paid (Paid = cash collected on delivery)
  async function handleStatusTransition(orderId: string, nextStatus: OrderStatus) {
    const current = orders.find((o) => o.order_id === orderId)
    if (!current || NEXT_STATUS[current.order_status] !== nextStatus) {
      alert('Invalid status transition.')
      return
    }

    setUpdatingId(orderId)
    try {
      // .eq on the current status makes the update safe if another admin already moved it
      const { data: updated, error: err } = await supabase
        .from('orders')
        .update({ order_status: nextStatus })
        .eq('order_id', orderId)
        .eq('order_status', current.order_status)
        .select('order_id')

      if (err) throw err
      if (!updated || updated.length === 0) {
        throw new Error('Order was not updated (already changed or not permitted). Refresh and retry.')
      }

      setOrders((prev) =>
        prev.map((o) => (o.order_id === orderId ? { ...o, order_status: nextStatus } : o)),
      )
    } catch (e: unknown) {
      alert(`Status transition failed: ${e instanceof Error ? e.message : 'Error'}`)
    } finally {
      setUpdatingId(null)
    }
  }

  // Next valid transition helper
  function getNextAction(status: OrderStatus): { label: string; next: OrderStatus; style: string } | null {
    switch (status) {
      case 'Pending':
        return { label: 'Dispatch (Ship)', next: 'Shipped', style: 'bg-blue-600 hover:bg-blue-700 text-white' }
      case 'Shipped':
        return { label: 'Mark Delivered', next: 'Delivered', style: 'bg-emerald-600 hover:bg-emerald-700 text-white' }
      case 'Delivered':
        return { label: 'Collect Cash (Paid)', next: 'Paid', style: 'bg-green-700 hover:bg-green-800 text-white' }
      case 'Paid':
        return null // Terminal completed state
    }
  }

  const filteredOrders = orders.filter((order) => {
    if (statusFilter !== 'All' && order.order_status !== statusFilter) {
      return false
    }
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase()
      const matchId = order.order_id.toLowerCase().includes(q)
      const matchAddress = order.delivery_address.toLowerCase().includes(q)
      return matchId || matchAddress
    }
    return true
  })

  // Summary counts
  const counts = {
    All: orders.length,
    Pending: orders.filter((o) => o.order_status === 'Pending').length,
    Shipped: orders.filter((o) => o.order_status === 'Shipped').length,
    Delivered: orders.filter((o) => o.order_status === 'Delivered').length,
    Paid: orders.filter((o) => o.order_status === 'Paid').length,
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-hw-dark">Admin – Order Fulfillment</h1>
          <p className="text-sm text-gray-500">
            Fulfill buyer orders, transition status, and print COD invoice slips.
          </p>
        </div>
        <button
          onClick={fetchOrders}
          className="btn-secondary text-xs px-3 py-1.5 self-start sm:self-auto"
        >
          ↻ Refresh Orders
        </button>
      </div>

      {/* Filter by Status (6.1) */}
      <div className="card space-y-3 print:hidden">
        <div className="flex flex-wrap gap-2 items-center">
          {(['All', 'Pending', 'Shipped', 'Delivered', 'Paid'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                statusFilter === st
                  ? 'bg-hw-red text-white shadow-sm'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <span>{st}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  statusFilter === st ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-800'
                }`}
              >
                {counts[st]}
              </span>
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder="Search by Order ID, name, phone or address..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
        />
      </div>

      {/* Orders List */}
      <div className="space-y-4 print:hidden">
        {loading ? (
          <div className="card text-center py-12 text-gray-500">Loading dealership orders...</div>
        ) : error ? (
          <div className="card text-center py-12 text-red-600 font-semibold">{error}</div>
        ) : filteredOrders.length === 0 ? (
          <div className="card text-center py-12 text-gray-400">
            <span className="text-4xl block mb-2">📦</span>
            No orders found matching the filter criteria.
          </div>
        ) : (
          filteredOrders.map((order) => {
            const isBusy = updatingId === order.order_id
            const nextAction = getNextAction(order.order_status)

            return (
              <div key={order.order_id} className="card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-100 gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-gray-500 bg-gray-100 px-2 py-1 rounded">
                      ID: {order.order_id.slice(0, 8)}...
                    </span>
                    <span className="text-xs text-gray-400">
                      {new Date(order.order_date).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        order.order_status === 'Paid'
                          ? 'bg-green-100 text-green-800 border border-green-300'
                          : order.order_status === 'Delivered'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : order.order_status === 'Shipped'
                          ? 'bg-blue-100 text-blue-800 border border-blue-300'
                          : 'bg-yellow-100 text-yellow-800 border border-yellow-300'
                      }`}
                    >
                      ● {order.order_status}
                    </span>
                    <span className="text-xs font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                      COD
                    </span>
                  </div>
                </div>

                {/* Details & Items */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="md:col-span-2 space-y-2">
                    <div className="font-semibold text-gray-700">Delivery Information:</div>
                    <p className="text-gray-600 bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                      {order.delivery_address}
                    </p>

                    <div className="pt-2 font-semibold text-gray-700">Items Ordered:</div>
                    <div className="space-y-1">
                      {order.order_items?.map((item) => (
                        <div
                          key={item.order_item_id}
                          className="flex justify-between items-center text-gray-600 bg-gray-50/50 px-2.5 py-1.5 rounded"
                        >
                          <span className="font-medium text-hw-dark">
                            {item.product?.product_name || 'Hot Wheels Car'}{' '}
                            <span className="text-gray-400 font-normal">
                              ({item.product?.series || 'Series'})
                            </span>
                          </span>
                          <span>
                            {item.quantity} × ৳{Number(item.unit_price).toFixed(2)} ={' '}
                            <strong>৳{(item.quantity * Number(item.unit_price)).toFixed(2)}</strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Summary & Transition Actions (6.2) */}
                  <div className="flex flex-col justify-between bg-gray-50 p-4 rounded-xl border border-gray-200">
                    <div>
                      <span className="text-gray-500 block mb-0.5">Total Amount Due</span>
                      <span className="text-2xl font-extrabold text-hw-red">
                        ৳{Number(order.total_amount).toFixed(2)}
                      </span>
                    </div>

                    <div className="space-y-2 pt-4">
                      {nextAction && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusTransition(order.order_id, nextAction.next)}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition-colors ${nextAction.style} disabled:opacity-50`}
                        >
                          {isBusy ? 'Updating...' : `→ ${nextAction.label}`}
                        </button>
                      )}

                      {!nextAction && (
                        <div className="text-[11px] text-center text-green-700 font-semibold">
                          ✓ Completed – cash collected
                        </div>
                      )}

                      {/* Invoice Slip button */}
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(order)}
                        className="btn-secondary w-full py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <span>🧾</span> View Invoice Slip
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* 6.2 Invoice Slip Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto print:static print:block print:bg-white print:p-0">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-6 shadow-2xl relative my-8 print:m-0 print:p-0 print:shadow-none print:w-full">
            {/* Header */}
            <div className="flex justify-between items-start border-b pb-4">
              <div>
                <div className="flex items-center gap-1.5 text-lg font-bold">
                  <span className="text-hw-yellow">🏎</span>
                  <span className="text-hw-dark">Bangla</span>
                  <span className="text-hw-red">Wheels</span>
                </div>
                <p className="text-xs text-gray-500">Official Hot Wheels Dealership</p>
              </div>

              <div className="text-right">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  INVOICE SLIP
                </span>
                <p className="font-mono text-xs font-semibold text-hw-dark">
                  #{selectedInvoice.order_id.slice(0, 8)}
                </p>
                <p className="text-[11px] text-gray-400">
                  {new Date(selectedInvoice.order_date).toLocaleDateString()}
                </p>
              </div>
            </div>

            {/* Recipient & COD Details */}
            <div className="text-xs space-y-1 bg-gray-50 p-3 rounded-lg border border-gray-200">
              <span className="font-bold text-gray-700 block">Deliver To:</span>
              <p className="text-gray-600 whitespace-pre-wrap">{selectedInvoice.delivery_address}</p>
              <div className="pt-2 flex justify-between font-semibold">
                <span>Payment Terms:</span>
                <span className="text-hw-red font-bold">CASH ON DELIVERY (COD)</span>
              </div>
              <div className="flex justify-between">
                <span>Fulfillment Status:</span>
                <span className="font-bold">{selectedInvoice.order_status}</span>
              </div>
            </div>

            {/* Table of items */}
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  <th className="pb-2">Item</th>
                  <th className="pb-2 text-center">Qty</th>
                  <th className="pb-2 text-right">Price</th>
                  <th className="pb-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {selectedInvoice.order_items?.map((it) => (
                  <tr key={it.order_item_id} className="border-b border-gray-100">
                    <td className="py-2">
                      <div className="font-medium text-hw-dark">{it.product?.product_name}</div>
                      <div className="text-[10px] text-gray-400">{it.product?.series}</div>
                    </td>
                    <td className="py-2 text-center">{it.quantity}</td>
                    <td className="py-2 text-right">৳{Number(it.unit_price).toFixed(2)}</td>
                    <td className="py-2 text-right font-semibold">
                      ৳{(it.quantity * Number(it.unit_price)).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Total */}
            <div className="border-t pt-3 flex justify-between items-baseline">
              <span className="font-bold text-sm text-hw-dark">Cash Due on Delivery:</span>
              <span className="text-2xl font-extrabold text-hw-red">
                ৳{Number(selectedInvoice.total_amount).toFixed(2)}
              </span>
            </div>

            {/* Footer buttons */}
            <div className="flex gap-2 justify-end pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-secondary text-xs px-4 py-2 font-semibold"
              >
                🖨 Print Invoice
              </button>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="btn-primary text-xs px-4 py-2 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
