-- ============================================================
-- BanglaWheels – Stock Reservation & Restoration Functions
-- Migration: 202611170005_stock_functions.sql
-- ============================================================

-- Function to safely reserve/deduct stock during checkout
CREATE OR REPLACE FUNCTION public.reserve_stock(p_product_id UUID, p_qty INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows_updated INTEGER;
BEGIN
  IF p_qty <= 0 THEN
    RETURN FALSE;
  END IF;

  UPDATE public.products
  SET stock_quantity = stock_quantity - p_qty
  WHERE product_id = p_product_id
    AND stock_quantity >= p_qty;

  GET DIAGNOSTICS v_rows_updated = ROW_COUNT;

  RETURN v_rows_updated > 0;
END;
$$;

-- Function to restore stock if checkout fails after deduction
CREATE OR REPLACE FUNCTION public.restore_stock(p_product_id UUID, p_qty INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_qty > 0 THEN
    UPDATE public.products
    SET stock_quantity = stock_quantity + p_qty
    WHERE product_id = p_product_id;
  END IF;
END;
$$;

-- Grant execution to authenticated and anon roles
GRANT EXECUTE ON FUNCTION public.reserve_stock(UUID, INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.restore_stock(UUID, INTEGER) TO authenticated, anon;
