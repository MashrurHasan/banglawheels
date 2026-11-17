/** Deliverable 5.2 – Order Placement & Inventory Deduction (Confirmation) */
import { useLocation, Link, Navigate } from 'react-router-dom'

interface LocationState {
  orderId?: string
  totalAmount?: number
  deliveryAddress?: string
  orderDate?: string
  itemCount?: number
}

export default function OrderSuccessPage() {
  const location = useLocation()
  const state = (location.state as LocationState) ?? {}

  if (!state.orderId) {
    return <Navigate to="/orders" replace />
  }

  return (
    <div className="max-w-xl mx-auto py-8 px-4 text-center space-y-6">
      <div className="card p-8 space-y-6">
        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-3xl mx-auto">
          ✓
        </div>

        <div>
          <h1 className="text-2xl font-bold text-hw-dark">Order Placed Successfully!</h1>
          <p className="text-sm text-gray-500 mt-1">
            Thank you for shopping at BanglaWheels! Your order has been registered.
          </p>
        </div>

        {/* Order Card details */}
        <div className="bg-gray-50 rounded-xl p-4 text-left space-y-3 text-xs sm:text-sm border border-gray-200">
          <div className="flex justify-between pb-2 border-b border-gray-200">
            <span className="text-gray-500">Order ID</span>
            <span className="font-mono font-semibold text-hw-dark text-xs">{state.orderId}</span>
          </div>

          <div className="flex justify-between pb-2 border-b border-gray-200">
            <span className="text-gray-500">Total Due (Cash on Delivery)</span>
            <span className="font-bold text-hw-red text-base">
              ৳{state.totalAmount ? Number(state.totalAmount).toFixed(2) : '0.00'}
            </span>
          </div>

          <div className="flex justify-between pb-2 border-b border-gray-200">
            <span className="text-gray-500">Payment Method</span>
            <span className="font-semibold text-hw-dark">Cash on Delivery (COD)</span>
          </div>

          <div className="flex justify-between pb-2 border-b border-gray-200">
            <span className="text-gray-500">Initial Status</span>
            <span className="inline-block px-2 py-0.5 rounded bg-yellow-100 text-yellow-800 font-semibold text-xs">
              Pending
            </span>
          </div>

          <div>
            <span className="text-gray-500 block mb-0.5">Delivery Address</span>
            <p className="text-gray-800 font-medium whitespace-pre-wrap">
              {state.deliveryAddress}
            </p>
          </div>
        </div>

        {/* COD cash reminder alert */}
        <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 text-xs text-amber-900 text-left flex items-start gap-2">
          <span className="text-base">💡</span>
          <div>
            <strong>Cash on Delivery Reminder:</strong> Our delivery rider will collect{' '}
            <span className="font-bold text-hw-red">
              ৳{state.totalAmount ? Number(state.totalAmount).toFixed(2) : '0.00'}
            </span>{' '}
            in cash upon delivery. Please have the exact amount ready.
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            to="/orders"
            className="btn-primary flex-1 py-2.5 text-center text-sm font-semibold"
          >
            Track in My Orders →
          </Link>
          <Link
            to="/products"
            className="btn-secondary flex-1 py-2.5 text-center text-sm font-semibold"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  )
}
