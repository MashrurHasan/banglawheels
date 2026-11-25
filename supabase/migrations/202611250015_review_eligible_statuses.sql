-- ============================================================
-- BanglaWheels – Allow 'Delivered' or 'Paid' orders for reviews
-- Migration: 202611250015_review_eligible_statuses.sql
-- Concern: Sprint 4 – Deliverable 12.1
--
-- Updates public.submit_review() so buyers whose order has reached
-- 'Delivered' OR 'Paid' (cash collected after delivery) are eligible
-- to submit or update a verified-purchase review.
-- ============================================================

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

  -- Find the most-recent completed (Delivered or Paid) order_item for this user+product
  SELECT oi.order_item_id INTO v_order_item
  FROM public.order_items oi
  JOIN public.orders o ON o.order_id = oi.order_id
  WHERE o.user_id = v_user_id
    AND oi.product_id = p_product_id
    AND o.order_status IN ('Delivered', 'Paid')
  ORDER BY o.order_date DESC
  LIMIT 1;

  IF v_order_item IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'You can only review products from a completed order (Delivered or Paid)');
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
