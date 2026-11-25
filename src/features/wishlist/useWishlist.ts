/**
 * Deliverable 8.1 – Wishlist Hook
 * Provides isWishlisted state and toggle for a given product.
 */
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'

interface UseWishlistResult {
  isWishlisted: boolean
  loading: boolean
  toggle: () => Promise<void>
}

export function useWishlist(productId: string): UseWishlistResult {
  const { user } = useAuth()
  const [isWishlisted, setIsWishlisted] = useState(false)
  const [loading, setLoading] = useState(false)

  const checkWishlisted = useCallback(async () => {
    if (!user || !productId) {
      setIsWishlisted(false)
      return
    }

    setLoading(true)
    try {
      // Find user's wishlist first
      const { data: wishlist } = await supabase
        .from('wishlists')
        .select('wishlist_id')
        .eq('user_id', user.id)
        .maybeSingle()

      if (!wishlist) {
        setIsWishlisted(false)
        return
      }

      const { data: item } = await supabase
        .from('wishlist_items')
        .select('wishlist_item_id')
        .eq('wishlist_id', wishlist.wishlist_id)
        .eq('product_id', productId)
        .maybeSingle()

      setIsWishlisted(item !== null)
    } catch {
      setIsWishlisted(false)
    } finally {
      setLoading(false)
    }
  }, [user, productId])

  useEffect(() => {
    checkWishlisted()
  }, [checkWishlisted])

  const toggle = useCallback(async (): Promise<void> => {
    if (!user) {
      // Redirect unauthenticated users to login
      window.location.href = '/login'
      return
    }
    if (!productId) return

    setLoading(true)
    try {
      if (isWishlisted) {
        const { error } = await supabase.rpc('remove_from_wishlist', {
          p_product_id: productId,
        })
        if (error) throw error
        setIsWishlisted(false)
      } else {
        const { error } = await supabase.rpc('add_to_wishlist', {
          p_product_id: productId,
        })
        if (error) throw error
        setIsWishlisted(true)
      }
    } catch (e: unknown) {
      console.error('[useWishlist] toggle error:', e instanceof Error ? e.message : e)
    } finally {
      setLoading(false)
    }
  }, [user, productId, isWishlisted])

  return { isWishlisted, loading, toggle }
}
