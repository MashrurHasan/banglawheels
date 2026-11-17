/** Deliverable 3.3 – Inventory Stock Adjustment & Status Flags */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

interface ProductInventory {
  product_id: string
  product_name: string
  series: string | null
  stock_quantity: number
  price: number
}

type StockFilter = 'all' | 'in_stock' | 'out_of_stock'

export default function AdminInventoryPage() {
  const [products, setProducts] = useState<ProductInventory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [filter, setFilter] = useState<StockFilter>('all')
  const [search, setSearch] = useState('')
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [directValues, setDirectValues] = useState<Record<string, string>>({})

  async function fetchInventory() {
    setLoading(true)
    setError(null)
    const { data, error: err } = await supabase
      .from('products')
      .select('product_id, product_name, series, stock_quantity, price')
      .order('product_name')

    if (err) {
      setError(err.message)
    } else {
      setProducts((data as ProductInventory[]) ?? [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchInventory()
  }, [])

  async function adjustStock(productId: string, delta: number) {
    const item = products.find((p) => p.product_id === productId)
    if (!item) return
    const newQty = Math.max(0, item.stock_quantity + delta)

    setUpdatingId(productId)
    const { error: err } = await supabase
      .from('products')
      .update({ stock_quantity: newQty })
      .eq('product_id', productId)

    if (err) {
      alert(`Failed to update stock: ${err.message}`)
    } else {
      setProducts((prev) =>
        prev.map((p) =>
          p.product_id === productId ? { ...p, stock_quantity: newQty } : p,
        ),
      )
    }
    setUpdatingId(null)
  }

  async function handleDirectSet(productId: string) {
    const valStr = directValues[productId]
    if (valStr === undefined || valStr === '') return
    const newQty = parseInt(valStr, 10)
    if (isNaN(newQty) || newQty < 0) {
      alert('Please enter a valid non-negative integer.')
      return
    }

    setUpdatingId(productId)
    const { error: err } = await supabase
      .from('products')
      .update({ stock_quantity: newQty })
      .eq('product_id', productId)

    if (err) {
      alert(`Failed to set stock: ${err.message}`)
    } else {
      setProducts((prev) =>
        prev.map((p) =>
          p.product_id === productId ? { ...p, stock_quantity: newQty } : p,
        ),
      )
      setDirectValues((prev) => ({ ...prev, [productId]: '' }))
    }
    setUpdatingId(null)
  }

  // Filtered products (stock_status is DERIVED, never from a stored DB column)
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.product_name.toLowerCase().includes(search.toLowerCase()) ||
      (p.series && p.series.toLowerCase().includes(search.toLowerCase()))

    if (!matchesSearch) return false

    if (filter === 'in_stock') return p.stock_quantity > 0
    if (filter === 'out_of_stock') return p.stock_quantity === 0
    return true
  })

  const inStockCount = products.filter((p) => p.stock_quantity > 0).length
  const outOfStockCount = products.filter((p) => p.stock_quantity === 0).length

  return (
    <div className="p-4 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-hw-dark">Admin – Inventory &amp; Stock</h1>
          <p className="text-sm text-gray-500">
            Real-time stock adjustments and derived status flags.
          </p>
        </div>

        {/* Quick summary stats */}
        <div className="flex gap-3 text-xs font-semibold">
          <span className="px-3 py-1.5 rounded-lg bg-green-50 text-green-700 border border-green-200">
            In Stock: {inStockCount}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200">
            Out of Stock: {outOfStockCount}
          </span>
        </div>
      </div>

      {/* Filter and search toolbar */}
      <div className="card flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <input
          type="text"
          placeholder="Search by name or series..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red flex-1 max-w-md"
        />

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-gray-600">Status:</span>
          {(['all', 'in_stock', 'out_of_stock'] as StockFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                filter === f
                  ? 'bg-hw-red text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {f === 'all'
                ? 'All'
                : f === 'in_stock'
                ? 'In Stock'
                : 'Out of Stock'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-x-auto">
        {loading ? (
          <p className="text-gray-500 text-sm py-6 text-center">Loading inventory…</p>
        ) : error ? (
          <p className="text-red-600 text-sm py-6 text-center">{error}</p>
        ) : filteredProducts.length === 0 ? (
          <p className="text-gray-500 text-sm py-6 text-center">No products match the criteria.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-600">
                <th className="pb-3 pr-3 font-semibold">Product Name</th>
                <th className="pb-3 pr-3 font-semibold hidden md:table-cell">Series</th>
                <th className="pb-3 pr-3 font-semibold">Status</th>
                <th className="pb-3 pr-3 font-semibold">Current Stock</th>
                <th className="pb-3 pr-3 font-semibold text-center">Quick Adjust</th>
                <th className="pb-3 font-semibold text-right">Direct Override</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => {
                const isOutOfStock = p.stock_quantity === 0
                const isBusy = updatingId === p.product_id

                return (
                  <tr
                    key={p.product_id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className="py-3 pr-3 font-medium text-hw-dark">
                      <div>{p.product_name}</div>
                      <div className="text-xs text-gray-400">৳{p.price.toFixed(2)}</div>
                    </td>
                    <td className="py-3 pr-3 text-gray-500 hidden md:table-cell">
                      {p.series || '—'}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          isOutOfStock
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : 'bg-green-100 text-green-700 border border-green-200'
                        }`}
                      >
                        {isOutOfStock ? 'Out of Stock' : 'In Stock'}
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-bold text-gray-800">
                      {p.stock_quantity}
                    </td>
                    <td className="py-3 pr-3 text-center">
                      <div className="inline-flex items-center gap-1 border border-gray-200 rounded-lg p-0.5">
                        <button
                          type="button"
                          disabled={isBusy || p.stock_quantity <= 0}
                          onClick={() => adjustStock(p.product_id, -1)}
                          className="w-7 h-7 flex items-center justify-center font-bold text-gray-600 hover:bg-gray-100 rounded disabled:opacity-40"
                          title="Decrease by 1"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => adjustStock(p.product_id, 1)}
                          className="w-7 h-7 flex items-center justify-center font-bold text-gray-600 hover:bg-gray-100 rounded disabled:opacity-40"
                          title="Increase by 1"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => adjustStock(p.product_id, 5)}
                          className="px-2 h-7 flex items-center justify-center text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded disabled:opacity-40"
                          title="Increase by 5"
                        >
                          +5
                        </button>
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <input
                          type="number"
                          min={0}
                          placeholder={String(p.stock_quantity)}
                          value={directValues[p.product_id] ?? ''}
                          onChange={(e) =>
                            setDirectValues({
                              ...directValues,
                              [p.product_id]: e.target.value,
                            })
                          }
                          className="w-16 border border-gray-300 rounded px-2 py-1 text-xs text-right focus:outline-none focus:ring-1 focus:ring-hw-red"
                        />
                        <button
                          type="button"
                          disabled={isBusy || !directValues[p.product_id]}
                          onClick={() => handleDirectSet(p.product_id)}
                          className="btn-secondary text-xs py-1 px-2.5 rounded disabled:opacity-40"
                        >
                          Set
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
