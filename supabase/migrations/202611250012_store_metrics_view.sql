-- ============================================================
-- BanglaWheels – Store Metrics & Inventory Health Views
-- Migration: 202611250012_store_metrics_view.sql
-- Concern: Sprint 4 – Deliverable 13.2
-- ============================================================

-- ── 1. store_order_summary view ───────────────────────────────
-- Total orders, total revenue, counts by status.
CREATE OR REPLACE VIEW public.store_order_summary AS
SELECT
  COUNT(*)::INTEGER                                            AS total_orders,
  COALESCE(SUM(total_amount), 0)::NUMERIC(12,2)               AS total_revenue,
  COUNT(*) FILTER (WHERE order_status = 'Pending')::INTEGER   AS pending_count,
  COUNT(*) FILTER (WHERE order_status = 'Shipped')::INTEGER   AS shipped_count,
  COUNT(*) FILTER (WHERE order_status = 'Delivered')::INTEGER AS delivered_count,
  COUNT(*) FILTER (WHERE order_status = 'Paid')::INTEGER      AS paid_count
FROM public.orders;

-- ── 2. low_stock_products view ────────────────────────────────
-- Products with stock_quantity between 1 and 5 (low but not zero).
CREATE OR REPLACE VIEW public.low_stock_products AS
SELECT
  p.product_id,
  p.product_name,
  p.series,
  p.stock_quantity,
  c.category_name
FROM public.products p
LEFT JOIN public.categories c ON c.category_id = p.category_id
WHERE p.stock_quantity > 0 AND p.stock_quantity <= 5
ORDER BY p.stock_quantity ASC, p.product_name ASC;

-- ── 3. out_of_stock_products view ─────────────────────────────
CREATE OR REPLACE VIEW public.out_of_stock_products AS
SELECT
  p.product_id,
  p.product_name,
  p.series,
  p.stock_quantity,
  c.category_name
FROM public.products p
LEFT JOIN public.categories c ON c.category_id = p.category_id
WHERE p.stock_quantity = 0
ORDER BY p.product_name ASC;

-- ── 4. top_selling_products view ─────────────────────────────
-- Top 5 products by total units sold across all Delivered orders.
CREATE OR REPLACE VIEW public.top_selling_products AS
SELECT
  p.product_id,
  p.product_name,
  p.series,
  p.price,
  SUM(oi.quantity)::INTEGER              AS total_sold,
  SUM(oi.quantity * oi.unit_price)::NUMERIC(12,2) AS total_revenue
FROM public.order_items oi
JOIN public.products p  ON p.product_id  = oi.product_id
JOIN public.orders o    ON o.order_id    = oi.order_id
WHERE o.order_status IN ('Delivered', 'Paid')
GROUP BY p.product_id, p.product_name, p.series, p.price
ORDER BY total_sold DESC, total_revenue DESC
LIMIT 5;

-- ── 5. Grant SELECT on all metric views to authenticated only ─
-- Anon (guest) cannot see store metrics; admin check is done in RLS or the app.
GRANT SELECT ON public.store_order_summary    TO authenticated;
GRANT SELECT ON public.low_stock_products     TO authenticated;
GRANT SELECT ON public.out_of_stock_products  TO authenticated;
GRANT SELECT ON public.top_selling_products   TO authenticated;
GRANT SELECT ON public.product_rating_summary TO authenticated, anon;
