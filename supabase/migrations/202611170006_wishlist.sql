-- ============================================================
-- BanglaWheels – Migration: 202611170006_wishlist.sql
-- Concern: Wishlist helper functions & move-to-cart (Deliverables 8.1, 8.2)
-- ============================================================

-- ── 1. add_to_wishlist(p_product_id UUID) ─────────────────────
-- Finds or creates the calling user's wishlist, then inserts the item idempotently.
CREATE OR REPLACE FUNCTION public.add_to_wishlist(p_product_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id     UUID := auth.uid();
  v_wishlist_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Find or create user's wishlist
  SELECT wishlist_id INTO v_wishlist_id
  FROM public.wishlists
  WHERE user_id = v_user_id
  LIMIT 1;

  IF NOT FOUND THEN
    INSERT INTO public.wishlists (user_id)
    VALUES (v_user_id)
    RETURNING wishlist_id INTO v_wishlist_id;
  END IF;

  -- Add product to wishlist items (idempotent)
  INSERT INTO public.wishlist_items (wishlist_id, product_id)
  VALUES (v_wishlist_id, p_product_id)
  ON CONFLICT (wishlist_id, product_id) DO NOTHING;
END;
$$;

-- ── 2. remove_from_wishlist(p_product_id UUID) ──────────────────
-- Deletes the product from the calling user's wishlist.
CREATE OR REPLACE FUNCTION public.remove_from_wishlist(p_product_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id     UUID := auth.uid();
  v_wishlist_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT wishlist_id INTO v_wishlist_id
  FROM public.wishlists
  WHERE user_id = v_user_id
  LIMIT 1;

  IF FOUND THEN
    DELETE FROM public.wishlist_items
    WHERE wishlist_id = v_wishlist_id
      AND product_id  = p_product_id;
  END IF;
END;
$$;

-- ── 3. move_wishlist_to_cart(p_product_id UUID) ────────────────
-- Quick move-to-cart: removes from wishlist, finds/creates cart, and upserts cart_item.
CREATE OR REPLACE FUNCTION public.move_wishlist_to_cart(p_product_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id     UUID := auth.uid();
  v_wishlist_id UUID;
  v_cart_id     UUID;
  v_stock       INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Check if product is in stock
  SELECT stock_quantity INTO v_stock
  FROM public.products
  WHERE product_id = p_product_id;

  IF v_stock IS NULL OR v_stock <= 0 THEN
    RAISE EXCEPTION 'Product is out of stock';
  END IF;

  -- Remove from wishlist
  SELECT wishlist_id INTO v_wishlist_id
  FROM public.wishlists
  WHERE user_id = v_user_id
  LIMIT 1;

  IF FOUND THEN
    DELETE FROM public.wishlist_items
    WHERE wishlist_id = v_wishlist_id
      AND product_id  = p_product_id;
  END IF;

  -- Find or create cart
  SELECT cart_id INTO v_cart_id
  FROM public.carts
  WHERE user_id = v_user_id
  LIMIT 1;

  IF NOT FOUND THEN
    INSERT INTO public.carts (user_id)
    VALUES (v_user_id)
    RETURNING cart_id INTO v_cart_id;
  END IF;

  -- Add to cart (increment quantity if already in cart, capped at available stock)
  INSERT INTO public.cart_items (cart_id, product_id, quantity)
  VALUES (v_cart_id, p_product_id, 1)
  ON CONFLICT (cart_id, product_id)
  DO UPDATE SET quantity = LEAST(public.cart_items.quantity + 1, v_stock);
END;
$$;

-- Grant execution to authenticated users
GRANT EXECUTE ON FUNCTION public.add_to_wishlist(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_from_wishlist(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.move_wishlist_to_cart(UUID) TO authenticated;
