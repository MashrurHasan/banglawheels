-- ============================================================
-- BanglaWheels – Reviews: SECURITY DEFINER Functions & Views
-- Migration: 202611250011_reviews_functions.sql
-- Concern: Sprint 4 – Deliverables 12.1, 12.2, 13.1
-- ============================================================

-- ── 1. is_hidden column for soft-delete moderation (13.1) ────
-- Reviews can be hidden by admin; hidden reviews excluded from public view & aggregates.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'reviews'
      AND column_name = 'is_hidden'
  ) THEN
    ALTER TABLE public.reviews ADD COLUMN is_hidden BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

-- Index to speed up flagged-review admin queries
CREATE INDEX IF NOT EXISTS idx_reviews_flagged ON public.reviews(is_flagged) WHERE is_flagged = TRUE;
CREATE INDEX IF NOT EXISTS idx_reviews_hidden  ON public.reviews(is_hidden)  WHERE is_hidden = TRUE;

-- ── 2. Drop & recreate public read policy to also exclude hidden ──
DROP POLICY IF EXISTS "reviews: public read non-flagged" ON public.reviews;
CREATE POLICY "reviews: public read non-flagged"
  ON public.reviews FOR SELECT
  USING (is_flagged = FALSE AND is_hidden = FALSE);

-- ── 3. SECURITY DEFINER function: submit_review (12.1) ───────
-- Verifies the buyer has a Delivered order containing the product.
-- Enforces one review per (user, product) using UPSERT on order_item_id.
CREATE OR REPLACE FUNCTION public.submit_review(
  p_product_id  UUID,
  p_rating      SMALLINT,
  p_comment     TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id      UUID := auth.uid();
  v_order_item   UUID;
  v_review_id    UUID;
  v_existing_id  UUID;
BEGIN
  -- Must be authenticated
  IF v_user_id IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'Not authenticated');
  END IF;

  -- Validate rating
  IF p_rating < 1 OR p_rating > 5 THEN
    RETURN json_build_object('ok', false, 'error', 'Rating must be between 1 and 5');
  END IF;

  -- Find the most-recent Delivered order_item for this user+product
  SELECT oi.order_item_id INTO v_order_item
  FROM public.order_items oi
  JOIN public.orders o ON o.order_id = oi.order_id
  WHERE o.user_id = v_user_id
    AND oi.product_id = p_product_id
    AND o.order_status = 'Delivered'
  ORDER BY o.order_date DESC
  LIMIT 1;

  IF v_order_item IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'You can only review products from a Delivered order');
  END IF;

  -- Check if the user already reviewed this product (by product_id uniqueness)
  SELECT review_id INTO v_existing_id
  FROM public.reviews
  WHERE user_id = v_user_id AND product_id = p_product_id
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    -- Update existing review
    UPDATE public.reviews
    SET rating     = p_rating,
        comment    = p_comment,
        is_flagged = FALSE,
        is_hidden  = FALSE
    WHERE review_id = v_existing_id
    RETURNING review_id INTO v_review_id;
  ELSE
    -- Insert new review
    INSERT INTO public.reviews (user_id, product_id, order_item_id, rating, comment)
    VALUES (v_user_id, p_product_id, v_order_item, p_rating, p_comment)
    RETURNING review_id INTO v_review_id;
  END IF;

  RETURN json_build_object('ok', true, 'review_id', v_review_id);

EXCEPTION
  WHEN unique_violation THEN
    -- Fallback: update if race condition hit the unique constraint
    UPDATE public.reviews
    SET rating = p_rating, comment = p_comment
    WHERE user_id = v_user_id AND product_id = p_product_id
    RETURNING review_id INTO v_review_id;
    RETURN json_build_object('ok', true, 'review_id', v_review_id);
  WHEN OTHERS THEN
    RETURN json_build_object('ok', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_review(UUID, SMALLINT, TEXT) TO authenticated;

-- ── 4. SECURITY DEFINER function: flag_review (13.1) ─────────
-- Any logged-in user can flag a review; admin can unflag.
CREATE OR REPLACE FUNCTION public.flag_review(
  p_review_id UUID,
  p_flag      BOOLEAN DEFAULT TRUE
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'Not authenticated');
  END IF;

  -- Any authenticated user may flag (set TRUE).
  -- Only admin may unflag (set FALSE).
  IF p_flag = FALSE AND NOT public.is_admin() THEN
    RETURN json_build_object('ok', false, 'error', 'Only admins can unflag reviews');
  END IF;

  UPDATE public.reviews
  SET is_flagged = p_flag
  WHERE review_id = p_review_id;

  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Review not found');
  END IF;

  RETURN json_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.flag_review(UUID, BOOLEAN) TO authenticated;

-- ── 5. SECURITY DEFINER function: moderate_review (13.1) ─────
-- Admin can hide, restore, or delete a review.
CREATE OR REPLACE FUNCTION public.moderate_review(
  p_review_id UUID,
  p_action    TEXT   -- 'hide' | 'restore' | 'delete'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RETURN json_build_object('ok', false, 'error', 'Admin only');
  END IF;

  IF p_action = 'hide' THEN
    UPDATE public.reviews SET is_hidden = TRUE, is_flagged = TRUE WHERE review_id = p_review_id;
  ELSIF p_action = 'restore' THEN
    UPDATE public.reviews SET is_hidden = FALSE, is_flagged = FALSE WHERE review_id = p_review_id;
  ELSIF p_action = 'delete' THEN
    DELETE FROM public.reviews WHERE review_id = p_review_id;
  ELSE
    RETURN json_build_object('ok', false, 'error', 'Invalid action');
  END IF;

  RETURN json_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.moderate_review(UUID, TEXT) TO authenticated;

-- ── 6. SQL view: product_rating_summary (12.2) ───────────────
-- Pre-aggregates average rating and review count per product.
-- Excludes hidden reviews so the aggregate stays honest.
CREATE OR REPLACE VIEW public.product_rating_summary AS
SELECT
  product_id,
  COUNT(*)::INTEGER                           AS review_count,
  ROUND(AVG(rating)::NUMERIC, 1)::FLOAT8     AS avg_rating
FROM public.reviews
WHERE is_flagged = FALSE AND is_hidden = FALSE
GROUP BY product_id;

-- ── 7. Policy: allow admin to read ALL reviews (including flagged/hidden) ─
-- The existing "reviews: admins manage all" policy (from migration 002) covers this.
-- No duplicate policy needed.
