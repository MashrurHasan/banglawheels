/**
 * Deliverable 10.1 – Personal Collection Showcase: create, add/remove items with photo
 * Deliverable 10.2 – Public/Private privacy toggle for a showcase
 * Extension: Add custom item or Add from shop (searchable picker)
 */
import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'

interface Showcase {
  collection_id: string
  user_id: string
  title: string
  description: string | null
  visibility: 'public' | 'private'
  created_at: string
  updated_at: string
}

interface ShopProduct {
  product_id: string
  product_name: string
  series: string | null
  price: number
  product_images: { image_url: string; sort_order: number }[]
}

interface ShowcaseItem {
  collection_item_id: string
  collection_id: string
  product_id: string | null
  model_name: string | null
  photo_url: string | null
  notes: string | null
  created_at: string
  product?: {
    product_id: string
    product_name: string
    series: string | null
    price: number
    product_images: { image_url: string; sort_order: number }[]
  } | null
}

export default function CollectionPage() {
  const { user } = useAuth()

  // Showcases state
  const [showcases, setShowcases] = useState<Showcase[]>([])
  const [loadingShowcases, setLoadingShowcases] = useState(true)
  const [showcasesError, setShowcasesError] = useState<string | null>(null)

  // Selected showcase + its items
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [items, setItems] = useState<ShowcaseItem[]>([])
  const [loadingItems, setLoadingItems] = useState(false)
  const [itemsError, setItemsError] = useState<string | null>(null)

  // Create showcase form
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newVisibility, setNewVisibility] = useState<'private' | 'public'>('private')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Add item form state
  const [showAddItem, setShowAddItem] = useState(false)
  const [addMode, setAddMode] = useState<'custom' | 'shop'>('custom')
  const [addingItem, setAddingItem] = useState(false)
  const [addItemError, setAddItemError] = useState<string | null>(null)

  // Custom item fields
  const [itemModelName, setItemModelName] = useState('')
  const [itemNotes, setItemNotes] = useState('')
  const [itemFile, setItemFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Shop item picker fields
  const [shopProducts, setShopProducts] = useState<ShopProduct[]>([])
  const [loadingShopProducts, setLoadingShopProducts] = useState(false)
  const [shopSearchQuery, setShopSearchQuery] = useState('')
  const [selectedShopProduct, setSelectedShopProduct] = useState<ShopProduct | null>(null)
  const [shopItemNotes, setShopItemNotes] = useState('')

  // Busy state for per-item/showcase actions
  const [busyShowcaseId, setBusyShowcaseId] = useState<string | null>(null)
  const [busyItemId, setBusyItemId] = useState<string | null>(null)

  // ── Fetch Showcases ───────────────────────────────────────────
  const fetchShowcases = useCallback(async () => {
    if (!user) return
    setLoadingShowcases(true)
    setShowcasesError(null)
    try {
      const { data, error } = await supabase
        .from('collections')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      setShowcases((data as Showcase[]) ?? [])
    } catch (e: unknown) {
      setShowcasesError(e instanceof Error ? e.message : 'Failed to load showcases')
    } finally {
      setLoadingShowcases(false)
    }
  }, [user])

  useEffect(() => {
    fetchShowcases()
  }, [fetchShowcases])

  // ── Fetch Showcase Items (with product join) ──────────────────
  const fetchItems = useCallback(async (collectionId: string) => {
    setLoadingItems(true)
    setItemsError(null)
    try {
      const { data, error } = await supabase
        .from('collection_items')
        .select(`
          collection_item_id, collection_id, product_id, model_name, photo_url, notes, created_at,
          product:products(
            product_id, product_name, series, price,
            product_images(image_url, sort_order)
          )
        `)
        .eq('collection_id', collectionId)
        .order('created_at', { ascending: false })
      if (error) throw error
      setItems((data as unknown as ShowcaseItem[]) ?? [])
    } catch (e: unknown) {
      setItemsError(e instanceof Error ? e.message : 'Failed to load items')
    } finally {
      setLoadingItems(false)
    }
  }, [])

  // ── Fetch Shop Products for Picker ────────────────────────────
  const fetchShopProducts = useCallback(async () => {
    if (shopProducts.length > 0) return
    setLoadingShopProducts(true)
    try {
      const { data, error } = await supabase
        .from('products')
        .select(`
          product_id, product_name, series, price,
          product_images(image_url, sort_order)
        `)
        .order('product_name', { ascending: true })
      if (error) throw error
      setShopProducts((data as unknown as ShopProduct[]) ?? [])
    } catch (e: unknown) {
      console.error('Failed to load shop products:', e)
    } finally {
      setLoadingShopProducts(false)
    }
  }, [shopProducts.length])

  function selectShowcase(id: string) {
    if (selectedId === id) {
      setSelectedId(null)
      setItems([])
      setShowAddItem(false)
    } else {
      setSelectedId(id)
      setShowAddItem(false)
      fetchItems(id)
    }
  }

  // Filtered shop products based on user search
  const filteredShopProducts = useMemo(() => {
    const q = shopSearchQuery.trim().toLowerCase()
    if (!q) return shopProducts
    return shopProducts.filter(
      (p) =>
        p.product_name.toLowerCase().includes(q) ||
        (p.series && p.series.toLowerCase().includes(q)),
    )
  }, [shopProducts, shopSearchQuery])

  // Set of product IDs already in the selected showcase
  const existingProductIds = useMemo(() => {
    const set = new Set<string>()
    items.forEach((item) => {
      if (item.product_id) set.add(item.product_id)
    })
    return set
  }, [items])

  // ── Create Showcase ───────────────────────────────────────────
  async function handleCreateShowcase(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !newTitle.trim()) return
    setCreating(true)
    setCreateError(null)
    try {
      const { data, error } = await supabase
        .from('collections')
        .insert({
          user_id: user.id,
          title: newTitle.trim(),
          description: newDesc.trim() || null,
          visibility: newVisibility,
        })
        .select('*')
        .single()
      if (error) throw error
      setShowcases((prev) => [data as Showcase, ...prev])
      setNewTitle('')
      setNewDesc('')
      setNewVisibility('private')
      setShowCreateForm(false)
    } catch (e: unknown) {
      setCreateError(e instanceof Error ? e.message : 'Failed to create showcase')
    } finally {
      setCreating(false)
    }
  }

  // ── Delete Showcase ───────────────────────────────────────────
  async function handleDeleteShowcase(collectionId: string) {
    if (!confirm('Delete this showcase and all its items? This cannot be undone.')) return
    setBusyShowcaseId(collectionId)
    try {
      const { error } = await supabase
        .from('collections')
        .delete()
        .eq('collection_id', collectionId)
      if (error) throw error
      setShowcases((prev) => prev.filter((s) => s.collection_id !== collectionId))
      if (selectedId === collectionId) {
        setSelectedId(null)
        setItems([])
      }
    } catch (e: unknown) {
      alert(`Could not delete: ${e instanceof Error ? e.message : 'Error'}`)
    } finally {
      setBusyShowcaseId(null)
    }
  }

  // ── 10.2 Privacy Toggle ───────────────────────────────────────
  async function handleToggleVisibility(showcase: Showcase) {
    const newVis = showcase.visibility === 'public' ? 'private' : 'public'
    setShowcases((prev) =>
      prev.map((s) =>
        s.collection_id === showcase.collection_id ? { ...s, visibility: newVis } : s,
      ),
    )
    setBusyShowcaseId(showcase.collection_id)
    try {
      const { error } = await supabase
        .from('collections')
        .update({ visibility: newVis })
        .eq('collection_id', showcase.collection_id)
      if (error) throw error
    } catch (e: unknown) {
      setShowcases((prev) =>
        prev.map((s) =>
          s.collection_id === showcase.collection_id
            ? { ...s, visibility: showcase.visibility }
            : s,
        ),
      )
      alert(`Could not update visibility: ${e instanceof Error ? e.message : 'Error'}`)
    } finally {
      setBusyShowcaseId(null)
    }
  }

  // ── Add Item: 1. Custom Item ───────────────────────────────────
  async function handleAddCustomItem(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !selectedId || !itemModelName.trim()) return
    setAddingItem(true)
    setAddItemError(null)
    try {
      let photoUrl: string | null = null

      if (itemFile) {
        const ext = itemFile.name.split('.').pop()
        const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
        const { error: uploadErr } = await supabase.storage
          .from('collection-photos')
          .upload(path, itemFile, { upsert: false })
        if (uploadErr) throw uploadErr
        const { data: urlData } = supabase.storage
          .from('collection-photos')
          .getPublicUrl(path)
        photoUrl = urlData.publicUrl
      }

      const { data, error } = await supabase
        .from('collection_items')
        .insert({
          collection_id: selectedId,
          product_id: null,
          model_name: itemModelName.trim(),
          notes: itemNotes.trim() || null,
          photo_url: photoUrl,
        })
        .select('*')
        .single()
      if (error) throw error

      setItems((prev) => [data as ShowcaseItem, ...prev])
      setItemModelName('')
      setItemNotes('')
      setItemFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setShowAddItem(false)
    } catch (e: unknown) {
      setAddItemError(e instanceof Error ? e.message : 'Failed to add item')
    } finally {
      setAddingItem(false)
    }
  }

  // ── Add Item: 2. From Shop ────────────────────────────────────
  async function handleAddShopItem(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !selectedId || !selectedShopProduct) return

    // Prevent duplicate shop products in the same showcase
    if (existingProductIds.has(selectedShopProduct.product_id)) {
      setAddItemError('This product is already in this showcase.')
      return
    }

    setAddingItem(true)
    setAddItemError(null)
    try {
      const sortedImgs = [...(selectedShopProduct.product_images ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order,
      )
      const primaryPhoto = sortedImgs[0]?.image_url || null

      const { data, error } = await supabase
        .from('collection_items')
        .insert({
          collection_id: selectedId,
          product_id: selectedShopProduct.product_id,
          model_name: selectedShopProduct.product_name,
          notes: shopItemNotes.trim() || null,
          photo_url: primaryPhoto,
        })
        .select(`
          collection_item_id, collection_id, product_id, model_name, photo_url, notes, created_at,
          product:products(
            product_id, product_name, series, price,
            product_images(image_url, sort_order)
          )
        `)
        .single()

      if (error) {
        if (error.code === '23505' || error.message.includes('unique')) {
          throw new Error('This product is already in this showcase.')
        }
        throw error
      }

      setItems((prev) => [data as unknown as ShowcaseItem, ...prev])
      setSelectedShopProduct(null)
      setShopItemNotes('')
      setShopSearchQuery('')
      setShowAddItem(false)
    } catch (e: unknown) {
      setAddItemError(e instanceof Error ? e.message : 'Failed to add shop item')
    } finally {
      setAddingItem(false)
    }
  }

  // ── Remove Item ───────────────────────────────────────────────
  async function handleRemoveItem(itemId: string) {
    setBusyItemId(itemId)
    try {
      const { error } = await supabase
        .from('collection_items')
        .delete()
        .eq('collection_item_id', itemId)
      if (error) throw error
      setItems((prev) => prev.filter((i) => i.collection_item_id !== itemId))
    } catch (e: unknown) {
      alert(`Could not remove item: ${e instanceof Error ? e.message : 'Error'}`)
    } finally {
      setBusyItemId(null)
    }
  }

  // ── Render ────────────────────────────────────────────────────
  if (loadingShowcases) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">Loading your showcases...</p>
      </div>
    )
  }

  if (showcasesError) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-600 font-semibold mb-2">{showcasesError}</p>
        <button onClick={fetchShowcases} className="btn-secondary text-sm">
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-hw-dark">My Collection Showcases</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Curate and share your Hot Wheels collection with the world.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="btn-primary text-sm px-4 py-2"
        >
          {showCreateForm ? '✕ Cancel' : '+ New Showcase'}
        </button>
      </div>

      {/* Create Showcase Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateShowcase}
          className="card p-5 space-y-4 border-2 border-hw-red/30"
        >
          <h2 className="text-base font-bold text-hw-dark">New Showcase</h2>
          {createError && (
            <p className="text-red-600 text-sm">{createError}</p>
          )}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Mainline 2024 Collection"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Description
            </label>
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={2}
              placeholder="A short description of this showcase..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red/40 resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Visibility
            </label>
            <select
              value={newVisibility}
              onChange={(e) => setNewVisibility(e.target.value as 'private' | 'public')}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red/40"
            >
              <option value="private">🔒 Private – only you</option>
              <option value="public">🌍 Public – anyone can view</option>
            </select>
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={creating || !newTitle.trim()}
              className="btn-primary text-sm px-4 py-2 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Showcase'}
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="btn-secondary text-sm px-4 py-2"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Showcase List */}
      {showcases.length === 0 ? (
        <div className="card text-center py-16 space-y-4">
          <span className="text-6xl">🏎</span>
          <h2 className="text-xl font-bold text-hw-dark">No showcases yet</h2>
          <p className="text-gray-500 text-sm max-w-sm mx-auto">
            Create your first showcase to start curating your Hot Wheels collection!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {showcases.map((s) => {
            const isSelected = selectedId === s.collection_id
            const isBusy = busyShowcaseId === s.collection_id

            return (
              <div
                key={s.collection_id}
                className={`card overflow-hidden transition-all ${
                  isSelected ? 'border-hw-red shadow-md' : ''
                }`}
              >
                {/* Showcase Header */}
                <div
                  className="p-4 flex items-start gap-3 cursor-pointer hover:bg-gray-50"
                  onClick={() => selectShowcase(s.collection_id)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-hw-dark truncate">
                        {s.title}
                      </h2>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          s.visibility === 'public'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {s.visibility === 'public' ? '🌍 Public' : '🔒 Private'}
                      </span>
                    </div>
                    {s.description && (
                      <p className="text-xs text-gray-500 mt-0.5 truncate">
                        {s.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {/* 10.2 Privacy Toggle */}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleToggleVisibility(s)
                      }}
                      className="btn-secondary text-xs px-2.5 py-1 disabled:opacity-50"
                      title={s.visibility === 'public' ? 'Make private' : 'Make public'}
                    >
                      {s.visibility === 'public' ? '🔒 Make Private' : '🌍 Make Public'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeleteShowcase(s.collection_id)
                      }}
                      className="text-gray-400 hover:text-red-600 p-1 text-sm disabled:opacity-40"
                      title="Delete showcase"
                    >
                      🗑
                    </button>
                    <span className="text-gray-400 text-sm">
                      {isSelected ? '▲' : '▼'}
                    </span>
                  </div>
                </div>

                {/* Expanded Items Panel */}
                {isSelected && (
                  <div className="border-t border-gray-100 bg-gray-50 p-4 space-y-4">
                    {/* Add Item Toggle Header */}
                    <div className="flex justify-between items-center">
                      <h3 className="text-sm font-semibold text-gray-700">
                        Showcase Items ({items.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !showAddItem
                          setShowAddItem(next)
                          if (next && addMode === 'shop') {
                            fetchShopProducts()
                          }
                        }}
                        className="btn-secondary text-xs px-3 py-1"
                      >
                        {showAddItem ? '✕ Cancel' : '+ Add Item'}
                      </button>
                    </div>

                    {/* Add Item Panel with Mode Selector */}
                    {showAddItem && (
                      <div className="bg-white rounded-xl p-4 border border-gray-200 space-y-4">
                        {/* Segmented Buttons for Mode */}
                        <div className="flex border-b border-gray-200 pb-3 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAddMode('custom')
                              setAddItemError(null)
                            }}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                              addMode === 'custom'
                                ? 'bg-hw-red text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                          >
                            <span>🏷️</span> Add My Own Item
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAddMode('shop')
                              setAddItemError(null)
                              fetchShopProducts()
                            }}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                              addMode === 'shop'
                                ? 'bg-hw-red text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                          >
                            <span>🏬</span> Add From Shop
                          </button>
                        </div>

                        {addItemError && (
                          <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-lg">
                            {addItemError}
                          </div>
                        )}

                        {/* MODE 1: Custom Item Form */}
                        {addMode === 'custom' && (
                          <form onSubmit={handleAddCustomItem} className="space-y-3">
                            <div>
                              <label className="block text-xs font-semibold text-gray-700 mb-1">
                                Model Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={itemModelName}
                                onChange={(e) => setItemModelName(e.target.value)}
                                placeholder="e.g. '67 Camaro (Mainline)"
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red/40"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-gray-700 mb-1">
                                Personal Notes
                              </label>
                              <input
                                type="text"
                                value={itemNotes}
                                onChange={(e) => setItemNotes(e.target.value)}
                                placeholder="Condition, variant, purchase location..."
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red/40"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-gray-700 mb-1">
                                Photo (optional, saved to collection-photos)
                              </label>
                              <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={(e) => setItemFile(e.target.files?.[0] ?? null)}
                                className="text-xs text-gray-600"
                              />
                            </div>
                            <div className="flex gap-2 pt-1">
                              <button
                                type="submit"
                                disabled={addingItem || !itemModelName.trim()}
                                className="btn-primary text-xs px-4 py-2 disabled:opacity-50"
                              >
                                {addingItem ? 'Adding...' : 'Add Custom Item'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setShowAddItem(false)}
                                className="btn-secondary text-xs px-4 py-2"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        )}

                        {/* MODE 2: Shop Product Picker Form */}
                        {addMode === 'shop' && (
                          <form onSubmit={handleAddShopItem} className="space-y-3">
                            {/* Selected Product Banner */}
                            {selectedShopProduct ? (
                              <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-12 h-12 bg-white rounded border border-green-200 overflow-hidden flex-shrink-0 flex items-center justify-center">
                                    {selectedShopProduct.product_images?.[0]?.image_url ? (
                                      <img
                                        src={selectedShopProduct.product_images[0].image_url}
                                        alt={selectedShopProduct.product_name}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <span className="text-xl">🏎</span>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-hw-dark truncate">
                                      {selectedShopProduct.product_name}
                                    </div>
                                    {selectedShopProduct.series && (
                                      <div className="text-[10px] text-hw-red font-semibold uppercase">
                                        {selectedShopProduct.series}
                                      </div>
                                    )}
                                    <div className="text-[11px] text-gray-500">
                                      ৳{Number(selectedShopProduct.price).toFixed(2)}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedShopProduct(null)}
                                  className="text-xs text-gray-500 hover:text-red-600 px-2 py-1 border border-gray-200 rounded hover:bg-white"
                                >
                                  Change
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <label className="block text-xs font-semibold text-gray-700">
                                  Select a Product from Shop <span className="text-red-500">*</span>
                                </label>
                                {/* Search input */}
                                <input
                                  type="text"
                                  value={shopSearchQuery}
                                  onChange={(e) => setShopSearchQuery(e.target.value)}
                                  placeholder="Search shop by name or series..."
                                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red/40"
                                />

                                {/* Picker Grid / List */}
                                {loadingShopProducts ? (
                                  <div className="text-center py-6 text-xs text-gray-500">
                                    Loading shop catalog...
                                  </div>
                                ) : filteredShopProducts.length === 0 ? (
                                  <div className="text-center py-6 text-xs text-gray-500 bg-gray-50 rounded-lg">
                                    {shopProducts.length === 0
                                      ? 'No products available in the shop.'
                                      : `No products matching "${shopSearchQuery}" found.`}
                                  </div>
                                ) : (
                                  <div className="max-h-56 overflow-y-auto space-y-1.5 border border-gray-200 rounded-lg p-2 bg-gray-50">
                                    {filteredShopProducts.map((p) => {
                                      const isAlreadyAdded = existingProductIds.has(p.product_id)
                                      const sortedImgs = [...(p.product_images ?? [])].sort(
                                        (a, b) => a.sort_order - b.sort_order,
                                      )
                                      const img = sortedImgs[0]?.image_url

                                      return (
                                        <div
                                          key={p.product_id}
                                          onClick={() => {
                                            if (!isAlreadyAdded) {
                                              setSelectedShopProduct(p)
                                              setAddItemError(null)
                                            }
                                          }}
                                          className={`flex items-center justify-between p-2 rounded-lg border transition-all ${
                                            isAlreadyAdded
                                              ? 'bg-gray-100 border-gray-200 opacity-60 cursor-not-allowed'
                                              : 'bg-white border-gray-200 hover:border-hw-red cursor-pointer shadow-xs'
                                          }`}
                                        >
                                          <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-10 h-10 bg-gray-100 rounded overflow-hidden flex-shrink-0 flex items-center justify-center">
                                              {img ? (
                                                <img
                                                  src={img}
                                                  alt={p.product_name}
                                                  className="w-full h-full object-cover"
                                                />
                                              ) : (
                                                <span className="text-base">🏎</span>
                                              )}
                                            </div>
                                            <div className="min-w-0">
                                              <p className="text-xs font-bold text-hw-dark truncate">
                                                {p.product_name}
                                              </p>
                                              <p className="text-[10px] text-gray-500">
                                                {p.series && (
                                                  <span className="text-hw-red font-medium mr-1.5">
                                                    {p.series}
                                                  </span>
                                                )}
                                                <span>৳{Number(p.price).toFixed(2)}</span>
                                              </p>
                                            </div>
                                          </div>

                                          <div className="flex-shrink-0 ml-2">
                                            {isAlreadyAdded ? (
                                              <span className="text-[10px] font-semibold text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full">
                                                In Showcase
                                              </span>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation()
                                                  setSelectedShopProduct(p)
                                                  setAddItemError(null)
                                                }}
                                                className="btn-secondary text-[11px] px-2 py-1"
                                              >
                                                Select
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      )
                                    })}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Optional Note for Shop Product */}
                            <div>
                              <label className="block text-xs font-semibold text-gray-700 mb-1">
                                Personal Notes (optional)
                              </label>
                              <input
                                type="text"
                                value={shopItemNotes}
                                onChange={(e) => setShopItemNotes(e.target.value)}
                                placeholder="Add a collector note (e.g. mint in blister pack, shelf #2)..."
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red/40"
                              />
                            </div>

                            <div className="flex gap-2 pt-1">
                              <button
                                type="submit"
                                disabled={addingItem || !selectedShopProduct}
                                className="btn-primary text-xs px-4 py-2 disabled:opacity-50"
                              >
                                {addingItem ? 'Adding to Showcase...' : 'Add to Showcase'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAddItem(false)
                                  setSelectedShopProduct(null)
                                }}
                                className="btn-secondary text-xs px-4 py-2"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    )}

                    {/* Items List */}
                    {loadingItems ? (
                      <p className="text-gray-500 text-sm text-center py-4">
                        Loading showcase items...
                      </p>
                    ) : itemsError ? (
                      <div className="text-center py-4">
                        <p className="text-red-600 text-sm mb-2">{itemsError}</p>
                        <button
                          onClick={() => fetchItems(s.collection_id)}
                          className="btn-secondary text-xs"
                        >
                          Retry
                        </button>
                      </div>
                    ) : items.length === 0 ? (
                      <div className="text-center py-8 space-y-2">
                        <span className="text-4xl">🚗</span>
                        <p className="text-gray-500 text-sm">
                          No items yet — add your first Hot Wheels from the shop or upload your own!
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {items.map((item) => {
                          const isItemBusy = busyItemId === item.collection_item_id

                          // Join resolution: fallback to item's own fields for custom items
                          const isShopItem = Boolean(item.product_id && item.product)
                          const displayName =
                            item.product?.product_name || item.model_name || 'Unnamed Model'
                          const series = item.product?.series

                          // Product photo from joined product_images, fallback to item.photo_url
                          const productImgs = [...(item.product?.product_images ?? [])].sort(
                            (a, b) => a.sort_order - b.sort_order,
                          )
                          const photo = productImgs[0]?.image_url || item.photo_url

                          return (
                            <div
                              key={item.collection_item_id}
                              className="bg-white rounded-xl border border-gray-200 overflow-hidden relative group shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between"
                            >
                              {/* Photo */}
                              <div className="aspect-square bg-gray-100 flex items-center justify-center overflow-hidden relative">
                                {photo ? (
                                  <img
                                    src={photo}
                                    alt={displayName}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-4xl">🏎</span>
                                )}

                                {/* Tag indicator: Shop Item vs Custom */}
                                <div className="absolute bottom-1.5 left-1.5">
                                  {isShopItem ? (
                                    <span className="bg-hw-dark/80 text-white text-[9px] font-bold px-1.5 py-0.5 rounded backdrop-blur-xs flex items-center gap-0.5">
                                      <span>🏬</span> Shop
                                    </span>
                                  ) : (
                                    <span className="bg-amber-800/80 text-white text-[9px] font-bold px-1.5 py-0.5 rounded backdrop-blur-xs flex items-center gap-0.5">
                                      <span>🏷️</span> Custom
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Info */}
                              <div className="p-2.5 flex-1 flex flex-col justify-between">
                                <div>
                                  {series && (
                                    <span className="text-[10px] font-bold text-hw-red uppercase block truncate">
                                      {series}
                                    </span>
                                  )}
                                  <p
                                    className="text-xs font-bold text-hw-dark line-clamp-2 leading-tight"
                                    title={displayName}
                                  >
                                    {displayName}
                                  </p>
                                </div>

                                {item.notes && (
                                  <p
                                    className="text-[11px] text-gray-500 italic mt-1.5 line-clamp-2 border-t border-gray-100 pt-1"
                                    title={item.notes}
                                  >
                                    "{item.notes}"
                                  </p>
                                )}
                              </div>

                              {/* Remove btn (visible on hover) */}
                              <button
                                type="button"
                                disabled={isItemBusy}
                                onClick={() => handleRemoveItem(item.collection_item_id)}
                                className="absolute top-1.5 right-1.5 bg-white/90 hover:bg-red-50 text-gray-400 hover:text-red-600 rounded-full w-6 h-6 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-40 shadow-xs"
                                title="Remove item from showcase"
                              >
                                ✕
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
