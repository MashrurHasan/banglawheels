import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

interface Category {
  category_id: string
  category_name: string
}

interface ProductRow {
  product_id: string
  product_name: string
  series: string
  price: number
  stock_quantity: number
  categories: { category_name: string } | null
  product_images: { image_url: string }[]
}

const PAGE_SIZE = 12

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

export default function CatalogPage() {
  // filters (2.2)
  const [searchText, setSearchText] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [categories, setCategories] = useState<Category[]>([])

  // pagination
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)

  // data
  const [products, setProducts] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const debouncedSearch = useDebounce(searchText, 300)
  const debouncedMin = useDebounce(minPrice, 300)
  const debouncedMax = useDebounce(maxPrice, 300)

  // Reset to page 1 whenever filters change
  useEffect(() => { setPage(1) }, [debouncedSearch, categoryId, debouncedMin, debouncedMax])

  // Load categories once
  useEffect(() => {
    supabase
      .from('categories')
      .select('category_id, category_name')
      .order('category_name')
      .then(({ data, error: err }) => {
        if (!err && data) setCategories(data as Category[])
      })
  }, [])

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const from = (page - 1) * PAGE_SIZE
      const to = from + PAGE_SIZE - 1

      let query = supabase
        .from('products')
        .select(
          `product_id, product_name, series, price, stock_quantity,
           categories(category_name),
           product_images(image_url)`,
          { count: 'exact' },
        )

      if (debouncedSearch) {
        query = query.or(
          `product_name.ilike.%${debouncedSearch}%,series.ilike.%${debouncedSearch}%`,
        )
      }
      if (categoryId) {
        query = query.eq('category_id', categoryId)
      }
      if (debouncedMin !== '') {
        query = query.gte('price', Number(debouncedMin))
      }
      if (debouncedMax !== '') {
        query = query.lte('price', Number(debouncedMax))
      }

      query = query.order('product_name').range(from, to)

      const { data, count, error: err } = await query
      if (err) throw err
      setProducts((data as unknown as ProductRow[]) ?? [])
      setTotal(count ?? 0)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load products')
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, categoryId, debouncedMin, debouncedMax])

  useEffect(() => { fetchProducts() }, [fetchProducts])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold mb-4">🏎 Hot Wheels Catalog</h1>

      {/* ── Filter bar (2.2) ── */}
      <div className="card mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        {/* Text search */}
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Search</label>
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Name or series…"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
          />
        </div>

        {/* Category dropdown */}
        <div className="min-w-[150px]">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red bg-white"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.category_id} value={c.category_id}>
                {c.category_name}
              </option>
            ))}
          </select>
        </div>

        {/* Price range */}
        <div className="flex gap-2 items-end">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Min ৳</label>
            <input
              type="number"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              min={0}
              placeholder="0"
              className="w-24 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Max ৳</label>
            <input
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              min={0}
              placeholder="∞"
              className="w-24 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
            />
          </div>
        </div>

        {/* Clear filters */}
        <button
          className="btn-secondary text-sm"
          onClick={() => {
            setSearchText('')
            setCategoryId('')
            setMinPrice('')
            setMaxPrice('')
          }}
        >
          Clear
        </button>
      </div>

      {/* Result count */}
      <p className="text-sm text-gray-500 mb-4">
        {loading ? 'Loading…' : `${total} product${total !== 1 ? 's' : ''} found`}
      </p>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-300 text-red-700 rounded-lg p-3 mb-4 text-sm">
          {error}
        </div>
      )}

      {/* No results */}
      {!loading && !error && products.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <p className="text-4xl mb-3">🔍</p>
          <p className="text-lg font-semibold">No products found</p>
          <p className="text-sm mt-1">Try adjusting your filters.</p>
        </div>
      )}

      {/* Product grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {products.map((p) => {
          const inStock = p.stock_quantity > 0
          const imageUrl = p.product_images?.[0]?.image_url ?? null
          return (
            <Link
              key={p.product_id}
              to={`/products/${p.product_id}`}
              className="card flex flex-col gap-2 hover:shadow-md transition-shadow cursor-pointer p-0 overflow-hidden"
            >
              {/* Image */}
              <div className="bg-gray-100 aspect-square flex items-center justify-center overflow-hidden">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={p.product_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-5xl">🏎</span>
                )}
              </div>

              {/* Info */}
              <div className="p-3 flex flex-col gap-1 flex-1">
                <p className="text-xs text-gray-500 truncate">{p.series}</p>
                <p className="font-semibold text-sm leading-tight line-clamp-2">{p.product_name}</p>
                {p.categories && (
                  <p className="text-xs text-gray-400 truncate">{p.categories.category_name}</p>
                )}
                <div className="mt-auto flex items-center justify-between pt-2">
                  <span className="font-bold text-hw-red text-sm">৳{p.price.toFixed(2)}</span>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      inStock
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-600'
                    }`}
                  >
                    {inStock ? 'In Stock' : 'Sold Out'}
                  </span>
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-8">
          <button
            className="btn-secondary disabled:opacity-40"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || loading}
          >
            ← Prev
          </button>
          <span className="text-sm text-gray-600">
            Page {page} of {totalPages}
          </span>
          <button
            className="btn-secondary disabled:opacity-40"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || loading}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  )
}
