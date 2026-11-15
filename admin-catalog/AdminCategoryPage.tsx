/** Deliverable 3.1 – Category & Series Taxonomy Setup */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

interface Category {
  category_id: string
  category_name: string
  description: string | null
}

interface FormState {
  category_name: string
  description: string
}

const EMPTY_FORM: FormState = { category_name: '', description: '' }

export default function AdminCategoryPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Add form
  const [addForm, setAddForm] = useState<FormState>(EMPTY_FORM)
  const [addLoading, setAddLoading] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)

  // Edit state
  const [editId, setEditId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<FormState>(EMPTY_FORM)
  const [editLoading, setEditLoading] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // Delete confirmation
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  async function fetchCategories() {
    setLoading(true)
    setError(null)
    const { data, error: err } = await supabase
      .from('categories')
      .select('category_id, category_name, description')
      .order('category_name')
    if (err) {
      setError(err.message)
    } else {
      setCategories((data as Category[]) ?? [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchCategories()
  }, [])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setAddLoading(true)
    setAddError(null)
    const { error: err } = await supabase.from('categories').insert({
      category_name: addForm.category_name.trim(),
      description: addForm.description.trim() || null,
    })
    if (err) {
      setAddError(err.message)
    } else {
      setAddForm(EMPTY_FORM)
      await fetchCategories()
    }
    setAddLoading(false)
  }

  function startEdit(cat: Category) {
    setEditId(cat.category_id)
    setEditForm({ category_name: cat.category_name, description: cat.description ?? '' })
    setEditError(null)
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editId) return
    setEditLoading(true)
    setEditError(null)
    const { error: err } = await supabase
      .from('categories')
      .update({
        category_name: editForm.category_name.trim(),
        description: editForm.description.trim() || null,
      })
      .eq('category_id', editId)
    if (err) {
      setEditError(err.message)
    } else {
      setEditId(null)
      await fetchCategories()
    }
    setEditLoading(false)
  }

  async function handleDelete() {
    if (!deleteId) return
    setDeleteLoading(true)
    const { error: err } = await supabase
      .from('categories')
      .delete()
      .eq('category_id', deleteId)
    if (err) {
      setError(err.message)
    } else {
      setDeleteId(null)
      await fetchCategories()
    }
    setDeleteLoading(false)
  }

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-hw-dark mb-6">Admin – Categories &amp; Series</h1>

      {/* ── Add Category Form ── */}
      <div className="card mb-6">
        <h2 className="text-lg font-semibold mb-4">Add Category</h2>
        <form onSubmit={handleAdd} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              required
              value={addForm.category_name}
              onChange={e => setAddForm(f => ({ ...f, category_name: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
              placeholder="e.g. Mainline, Premium, Exclusive"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <input
              type="text"
              value={addForm.description}
              onChange={e => setAddForm(f => ({ ...f, description: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
              placeholder="Optional description"
            />
          </div>
          <button
            type="submit"
            disabled={addLoading}
            className="btn-primary whitespace-nowrap"
          >
            {addLoading ? 'Adding…' : 'Add Category'}
          </button>
        </form>
        {addError && (
          <p className="mt-2 text-sm text-red-600">{addError}</p>
        )}
      </div>

      {/* ── Category Table ── */}
      <div className="card overflow-x-auto">
        {loading ? (
          <p className="text-gray-500 text-sm py-4 text-center">Loading…</p>
        ) : error ? (
          <p className="text-red-600 text-sm py-4 text-center">{error}</p>
        ) : categories.length === 0 ? (
          <p className="text-gray-500 text-sm py-4 text-center">No categories yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-600">
                <th className="pb-2 pr-4 font-semibold">Category Name</th>
                <th className="pb-2 pr-4 font-semibold">Description</th>
                <th className="pb-2 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map(cat => (
                <tr key={cat.category_id} className="border-b border-gray-100 last:border-0">
                  {editId === cat.category_id ? (
                    /* ── Inline Edit Row ── */
                    <td colSpan={3} className="py-3">
                      <form onSubmit={handleEdit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
                        <input
                          type="text"
                          required
                          value={editForm.category_name}
                          onChange={e => setEditForm(f => ({ ...f, category_name: e.target.value }))}
                          className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
                        />
                        <input
                          type="text"
                          value={editForm.description}
                          onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))}
                          className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-hw-red"
                          placeholder="Description"
                        />
                        <div className="flex gap-2">
                          <button type="submit" disabled={editLoading} className="btn-primary text-sm py-1.5">
                            {editLoading ? 'Saving…' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditId(null)}
                            className="btn-secondary text-sm py-1.5"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                      {editError && <p className="mt-1 text-xs text-red-600">{editError}</p>}
                    </td>
                  ) : (
                    /* ── Normal Row ── */
                    <>
                      <td className="py-3 pr-4 font-medium text-hw-dark">{cat.category_name}</td>
                      <td className="py-3 pr-4 text-gray-500">{cat.description ?? '—'}</td>
                      <td className="py-3 text-right">
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => startEdit(cat)}
                            className="btn-secondary text-xs py-1 px-3"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteId(cat.category_id)}
                            className="bg-red-100 text-red-700 font-semibold text-xs py-1 px-3 rounded-lg hover:bg-red-200 transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Delete Confirmation Modal ── */}
      {deleteId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="card max-w-sm w-full">
            <h3 className="text-lg font-semibold text-hw-dark mb-2">Delete Category?</h3>
            <p className="text-gray-600 text-sm mb-4">
              This will permanently delete the category. Products in this category may be affected.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setDeleteId(null)}
                className="btn-secondary"
                disabled={deleteLoading}
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleteLoading}
                className="btn-primary"
              >
                {deleteLoading ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
