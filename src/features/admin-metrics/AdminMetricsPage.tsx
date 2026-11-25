/**
 * Deliverable 13.2 – Store Metrics & Inventory Health Overview (Admin)
 * Displays: total orders, revenue, order status breakdown,
 * low-stock products, out-of-stock products, top 5 selling products.
 * All aggregates come from SQL views – no row dumps.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

interface OrderSummary {
  total_orders: number
  total_revenue: number
  pending_count: number
  shipped_count: number
  delivered_count: number
  paid_count: number
}

interface StockProduct {
  product_id: string
  product_name: string
  series: string | null
  stock_quantity: number
  category_name: string | null
}

interface TopProduct {
  product_id: string
  product_name: string
  series: string | null
  price: number
  total_sold: number
  total_revenue: number
}

function MetricCard({
  label,
  value,
  sub,
  color = 'gray',
}: {
  label: string
  value: string | number
  sub?: string
  color?: 'red' | 'green' | 'amber' | 'blue' | 'gray'
}) {
  const colorMap = {
    red:   'bg-red-50 border-red-200 text-red-700',
    green: 'bg-green-50 border-green-200 text-green-700',
    amber: 'bg-amber-50 border-amber-200 text-amber-700',
    blue:  'bg-blue-50 border-blue-200 text-blue-700',
    gray:  'bg-gray-50 border-gray-200 text-gray-700',
  }
  return (
    <div className={`rounded-xl border p-5 ${colorMap[color]}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{label}</p>
      <p className="text-3xl font-extrabold mt-1">{value}</p>
      {sub && <p className="text-xs opacity-60 mt-0.5">{sub}</p>}
    </div>
  )
}

export default function AdminMetricsPage() {
  const [summary, setSummary] = useState<OrderSummary | null>(null)
  const [lowStock, setLowStock] = useState<StockProduct[]>([])
  const [outOfStock, setOutOfStock] = useState<StockProduct[]>([])
  const [topProducts, setTopProducts] = useState<TopProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadAll() {
      setLoading(true)
      setError(null)
      try {
        const [sumRes, lowRes, ooRes, topRes] = await Promise.all([
          supabase.from('store_order_summary').select('*').maybeSingle(),
          supabase.from('low_stock_products').select('*'),
          supabase.from('out_of_stock_products').select('*'),
          supabase.from('top_selling_products').select('*'),
        ])

        if (sumRes.error) throw sumRes.error
        if (lowRes.error) throw lowRes.error
        if (ooRes.error)  throw ooRes.error
        if (topRes.error) throw topRes.error

        setSummary((sumRes.data as unknown as OrderSummary) ?? null)
        setLowStock((lowRes.data as unknown as StockProduct[]) ?? [])
        setOutOfStock((ooRes.data as unknown as StockProduct[]) ?? [])
        setTopProducts((topRes.data as unknown as TopProduct[]) ?? [])
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load metrics')
      } finally {
        setLoading(false)
      }
    }
    loadAll()
  }, [])

  if (loading) {
    return (
      <div className="card text-center py-16">
        <p className="text-gray-500">Loading store metrics...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 font-semibold mb-3">{error}</p>
        <button onClick={() => window.location.reload()} className="btn-secondary text-sm">
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-hw-dark">📊 Store Metrics & Inventory Health</h1>
        <p className="text-sm text-gray-500 mt-1">
          Real-time overview of orders, revenue, and stock status.
        </p>
      </div>

      {/* ── Order Summary ── */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-gray-800 border-b border-gray-200 pb-1">
          Order Overview
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <MetricCard
            label="Total Orders"
            value={summary?.total_orders ?? 0}
            color="blue"
          />
          <MetricCard
            label="Revenue"
            value={`৳${Number(summary?.total_revenue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
            color="green"
          />
          <MetricCard
            label="Pending"
            value={summary?.pending_count ?? 0}
            color="amber"
          />
          <MetricCard
            label="Shipped"
            value={summary?.shipped_count ?? 0}
            color="blue"
          />
          <MetricCard
            label="Delivered"
            value={summary?.delivered_count ?? 0}
            color="green"
          />
          <MetricCard
            label="Paid (COD)"
            value={summary?.paid_count ?? 0}
            color="gray"
          />
        </div>
      </section>

      {/* ── Top 5 Selling Products ── */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-gray-800 border-b border-gray-200 pb-1">
          🏆 Top 5 Selling Products
        </h2>
        {topProducts.length === 0 ? (
          <p className="text-sm text-gray-500 py-4">No sales data yet.</p>
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs text-gray-500 uppercase">
                  <th className="text-left px-4 py-3">#</th>
                  <th className="text-left px-4 py-3">Product</th>
                  <th className="text-right px-4 py-3">Units Sold</th>
                  <th className="text-right px-4 py-3">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((p, idx) => (
                  <tr key={p.product_id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 text-xs font-bold text-gray-400">#{idx + 1}</td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/products/${p.product_id}`}
                        className="font-semibold text-hw-dark hover:text-hw-red transition-colors"
                      >
                        {p.product_name}
                      </Link>
                      {p.series && (
                        <p className="text-[10px] text-hw-red font-semibold uppercase">{p.series}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-gray-700">
                      {p.total_sold.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-green-700">
                      ৳{Number(p.total_revenue).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Inventory Health ── */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-gray-800 border-b border-gray-200 pb-1">
          Inventory Health
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Low Stock */}
          <div className="card overflow-hidden">
            <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-amber-800">
                ⚠️ Low Stock ({lowStock.length})
              </h3>
              <span className="text-xs text-amber-600">≤ 5 units remaining</span>
            </div>
            {lowStock.length === 0 ? (
              <p className="px-5 py-6 text-sm text-gray-500">No low-stock products. 🎉</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {lowStock.map((p) => (
                  <li key={p.product_id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/products/${p.product_id}`}
                        className="text-sm font-semibold text-hw-dark hover:text-hw-red truncate block"
                      >
                        {p.product_name}
                      </Link>
                      <p className="text-[10px] text-gray-400">{p.category_name ?? '—'}</p>
                    </div>
                    <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full flex-shrink-0">
                      {p.stock_quantity} left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Out of Stock */}
          <div className="card overflow-hidden">
            <div className="px-5 py-3 bg-red-50 border-b border-red-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-red-800">
                🚫 Out of Stock ({outOfStock.length})
              </h3>
              <Link
                to="/admin/inventory"
                className="text-xs text-hw-red hover:underline font-medium"
              >
                Manage Inventory →
              </Link>
            </div>
            {outOfStock.length === 0 ? (
              <p className="px-5 py-6 text-sm text-gray-500">All products are in stock. 🎉</p>
            ) : (
              <ul className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
                {outOfStock.map((p) => (
                  <li key={p.product_id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/products/${p.product_id}`}
                        className="text-sm font-semibold text-hw-dark hover:text-hw-red truncate block"
                      >
                        {p.product_name}
                      </Link>
                      <p className="text-[10px] text-gray-400">{p.category_name ?? '—'}</p>
                    </div>
                    <span className="text-xs font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full flex-shrink-0">
                      0 left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
