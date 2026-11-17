/** Deliverable 3.2 – Product CRUD & Multi-Image Upload */
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'

interface Category {
  category_id: string
  category_name: string
}

interface ProductImage {
  image_id: string
  image_url: string
  sort_order: number
}

interface Product {
  product_id: string
  product_name: string
  series: string | null
  category_id: string | null
  description: string | null
  price: number
  stock_quantity: number
  category?: { category_name: string } | null
  product_images?: ProductImage[]
}

interface ProductForm {
  product_name: string
  series: string
  category_id: string
  description: string
  price: string
  stock_quantity: string
}

const EMPTY_FORM: ProductForm = {
  product_name: '',
  series: '',
  category_id: '',
  description: '',
  price: '',
  stock_quantity: '',
}

function productToForm(p: Product): ProductForm {
  return {
    product_name: p.product_name,
    series: p.series ?? '',
    category_id: p.category_id ?? '',
    description: p.description ?? '',
    price: String(p.price),
    stock_quantity: String(p.stock_quantity),
  }
}

export default function AdminProductPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Modal / form state
  const [modalOpen, setModalOpen] = useState(false)
  const [editProduct, setEditProduct] = useState<Product | null>(null) // null = add mode
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM)
  const [formLoading, setFormLoading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Image upload
  const [imageFiles, setImageFiles] = useState<File[]>([])
  const [uploadProgress, setUploadProgress] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Delete state
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  // Image delete
  const [imgDeleteLoading, setImgDeleteLoading] = useState<string | null>(null)

  async function fetchData() {
    setLoading(true)
    setError(null)
    const [prodRes, catRes] = await Promise.all([
      supabase
        .from('products')
        .select('product_id, product_name, series, category_id, description, price, stock_quantity, category:categories(category_name), product_images(image_id, image_url, sort_order)')
        .order('product_name'),
      supabase.from('categories').select('category_id, category_name').order('category_name'),
    ])
    if (prodRes.error) {
      setError(prodRes.error.message)
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Supabase join returns complex nested type
      setProducts((prodRes.data as any) ?? [])
    }
    if (!catRes.error) {
      setCategories((catRes.data as Category[]) ?? [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  function openAdd() {
    setEditProduct(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setImageFiles([])
    setUploadProgress(null)
    setModalOpen(true)
  }

  function openEdit(p: Product) {
    setEditProduct(p)
    setForm(productToForm(p))
    setFormError(null)
    setImageFiles([])
    setUploadProgress(null)
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setEditProduct(null)
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    const existing = editProduct?.product_images?.length ?? 0
    const remaining = 5 - existing
    setImageFiles(files.slice(0, remaining))
  }

  async function uploadImages(productId: string) {
    if (imageFiles.length === 0) return
    const existingCount = editProduct?.product_images?.length ?? 0
    for (let i = 0; i < imageFiles.length; i++) {
      const file = imageFiles[i]
      const ext = file.name.split('.').pop()
      const path = `${productId}/${Date.now()}-${i}.${ext}`
      setUploadProgress(`Uploading image ${i + 1} of ${imageFiles.length}…`)
      const { error: upErr } = await supabase.storage
        .from('product-images')
        .upload(path, file, { upsert: false })
      if (upErr) {
        throw new Error(`Image upload failed: ${upErr.message}`)
      }
      const { data: urlData } = supabase.storage
        .from('product-images')
        .getPublicUrl(path)
      await supabase.from('product_images').insert({
        product_id: productId,
        image_url: urlData.publicUrl,
        sort_order: existingCount + i + 1,
      })
    }
    setUploadProgress(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormLoading(true)
    setFormError(null)

    const payload = {
      product_name: form.product_name.trim(),
      series: form.series.trim() || null,
      category_id: form.category_id || null,
      description: form.description.trim() || null,
      price: parseFloat(form.price),
      stock_quantity: parseInt(form.stock_quantity, 10),
    }

    if (isNaN(payload.price) || payload.price < 0) {
      setFormError('Price must be a valid non-negative number.')
      setFormLoading(false)
      return
    }
    if (isNaN(payload.stock_quantity) || payload.stock_quantity < 0) {
      setFormError('Stock quantity must be a valid non-negative integer.')
      setFormLoading(false)
      return
    }

    try {
      if (editProduct) {
        // Update
        const { error: updErr } = await supabase
          .from('products')
          .update(payload)
          .eq('product_id', editProduct.product_id)
        if (updErr) throw new Error(updErr.message)
        await uploadImages(editProduct.product_id)
      } else {
        // Insert
        const { data, error: insErr } = await supabase
          .from('products')
          .insert(payload)
          .select('product_id')
          .single()
        if (insErr) throw new Error(insErr.message)
        await uploadImages(data.product_id)
      }
      closeModal()
      await fetchData()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'An error occurred.')
    } finally {
      setFormLoading(false)
    }
  }

  async function handleDelete() {
    if (!deleteId) return
    setDeleteLoading(true)
    const { error: err } = await supabase.from('products').delete().eq('product_id', deleteId)
    if (err) {
      setError(err.message)
    } else {
      setDeleteId(null)
      await fetchData()
    }
    setDeleteLoading(false)
  }

  async function handleDeleteImage(img: ProductImage) {
    setImgDeleteLoading(img.image_id)
    // Extract storage path from URL: everything after /object/public/product-images/
    const marker = '/object/public/product-images/'
    const idx = img.image_url.indexOf(marker)
    if (idx !== -1) {
      const storagePath = img.image_url.slice(idx + marker.length)
      await supabase.storage.from('product-images').remove([storagePath])
    }
    await supabase.from('product_images').delete().eq('image_id', img.image_id)
    setImgDeleteLoading(null)
    await fetchData()
    // Keep modal open with updated product
    if (editProduct) {
      const refreshed = await supabase
        .from('products')
        .select('product_id, product_name, series, category_id, description, price, stock_quantity, category:categories(category_name), product_images(image_id, image_url, sort_order)')
        .eq('product_id', editProduct.product_id)
        .single()
      if (!refreshed.error && refreshed.data) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Supabase join returns complex nested type
        setEditProduct(refreshed.data as any)
      }
    }
  }

  const categoryName = (catId: string | null) =>
    categories.find(c => c.category_id === catId)?.category_name ?? '—'

  return (
    <div className="p-4 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold text-hw-dark">Admin – Products</h1>
        <button onClick={openAdd} className="btn-primary">+ Add Product</button>
      </div>

      {/* ── Product Table ── */}
      <div className="card overflow-x-auto">
        {loading ? (
          <p className="text-gray-500 text-sm py-6 text-center">Loading…</p>
        ) : error ? (
          <p className="text-red-600 text-sm py-6 text-center">{error}</p>
        ) : products.length === 0 ? (
          <p className="text-gray-500 text-sm py-6 text-center">No products yet. Add one above.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-600">
                <th className="pb-2 pr-3 font-semibold">Name</th>
                <th className="pb-2 pr-3 font-semibold hidden sm:table-cell">Category</th>
                <th className="pb-2 pr-3 font-semibold">Price</th>
                <th className="pb-2 pr-3 font-semibold hidden md:table-cell">Stock</th>
                <th className="pb-2 pr-3 font-semibold hidden lg:table-cell">Images</th>
                <th className="pb-2 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map(p => (
                <tr key={p.product_id} className="border-b border-gray-100 last:border-0">
                  <td className="py-3 pr-3 font-medium text-hw-dark">
                    <div>{p.product_name}</div>
                    {p.series && <div className="text-xs text-gray-400">{p.series}</div>}
                  </td>
                  <td className="py-3 pr-3 text-gray-500 hidden sm:table-cell">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- nested join type */}
                    {(p as any).category?.category_name ?? categoryName(p.category_id)}
                  </td>
                  <td className="py-3 pr-3 text-gray-700">৳{p.price.toLocaleString()}</td>
                  <td className="py-3 pr-3 text-gray-700 hidden md:table-cell">{p.stock_quantity}</td>
                  <td className="py-3 pr-3 text-gray-500 hidden lg:table-cell">
                    {p.product_images?.length ?? 0}
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => openEdit(p)}
                        className="btn-secondary text-xs py-1 px-3"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setDeleteId(p.product_id)}
                        className="bg-red-100 text-red-700 font-semibold text-xs py-1 px-3 rounded-lg hover:bg-red-200 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Add / Edit Modal ── */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="card w-full max-w-lg my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-hw-dark">
                {editProduct ? 'Edit Product' : 'Add Product'}
              </h2>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold leading-none"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={form.product_name}
                  onChange={e => setForm(f => ({ ...f, product_name: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Series</label>
                <input
                  type="text"
                  value={form.series}
                  onChange={e => setForm(f => ({ ...f, series: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
                  placeholder="e.g. HW Race Team, HW Exotics"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <select
                  value={form.category_id}
                  onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
                >
                  <option value="">— No category —</option>
                  {categories.map(c => (
                    <option key={c.category_id} value={c.category_id}>{c.category_name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red resize-none"
                />
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Price (৳) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={form.price}
                    onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Stock Qty *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1}
                    value={form.stock_quantity}
                    onChange={e => setForm(f => ({ ...f, stock_quantity: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
                  />
                </div>
              </div>

              {/* ── Image Upload ── */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Upload Images (up to 5 total)
                </label>
                {/* Existing images */}
                {editProduct && editProduct.product_images && editProduct.product_images.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {editProduct.product_images.map(img => (
                      <div key={img.image_id} className="relative group">
                        <img
                          src={img.image_url}
                          alt="Product"
                          className="w-16 h-16 object-cover rounded-lg border border-gray-200"
                        />
                        <button
                          type="button"
                          disabled={imgDeleteLoading === img.image_id}
                          onClick={() => handleDeleteImage(img)}
                          className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-label="Delete image"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="text-sm text-gray-600 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-hw-yellow file:text-hw-dark hover:file:bg-yellow-400"
                />
                {imageFiles.length > 0 && (
                  <p className="text-xs text-gray-500 mt-1">{imageFiles.length} file(s) selected</p>
                )}
                {uploadProgress && (
                  <p className="text-xs text-blue-600 mt-1">{uploadProgress}</p>
                )}
              </div>

              {formError && (
                <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{formError}</p>
              )}

              <div className="flex gap-3 justify-end pt-2">
                <button type="button" onClick={closeModal} className="btn-secondary" disabled={formLoading}>
                  Cancel
                </button>
                <button type="submit" disabled={formLoading} className="btn-primary">
                  {formLoading ? (uploadProgress ?? 'Saving…') : editProduct ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {deleteId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="card max-w-sm w-full">
            <h3 className="text-lg font-semibold text-hw-dark mb-2">Delete Product?</h3>
            <p className="text-gray-600 text-sm mb-4">
              This will permanently delete the product and all its images.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteId(null)} className="btn-secondary" disabled={deleteLoading}>
                Cancel
              </button>
              <button onClick={handleDelete} disabled={deleteLoading} className="btn-primary">
                {deleteLoading ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
