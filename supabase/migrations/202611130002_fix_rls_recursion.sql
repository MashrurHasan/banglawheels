-- ============================================================
-- BanglaWheels – Fix Infinite RLS Recursion on Profiles
-- Migration: 202611130002_fix_rls_recursion.sql
-- ============================================================

-- ── 1. Create SECURITY DEFINER function to check admin role ──
-- Using SECURITY DEFINER and SET search_path = public prevents
-- recursive RLS policy evaluations when checking profiles.role.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Grant execution to authenticated and anon roles
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon;

-- ── 2. Drop legacy policies that performed inline recursive lookups ──
DROP POLICY IF EXISTS "profiles: admins read all" ON public.profiles;
DROP POLICY IF EXISTS "categories: admins write" ON public.categories;
DROP POLICY IF EXISTS "products: admins write" ON public.products;
DROP POLICY IF EXISTS "product_images: admins write" ON public.product_images;
DROP POLICY IF EXISTS "restock_alerts: admins read" ON public.restock_alerts;
DROP POLICY IF EXISTS "orders: admins manage all" ON public.orders;
DROP POLICY IF EXISTS "order_items: admins manage all" ON public.order_items;
DROP POLICY IF EXISTS "reviews: admins manage all" ON public.reviews;
DROP POLICY IF EXISTS "notifications: admins insert" ON public.notifications;

-- ── 3. Recreate policies using public.is_admin() ─────────────

-- 1. PROFILES
CREATE POLICY "profiles: admins read all"
  ON public.profiles FOR SELECT
  USING (public.is_admin());

-- 2. CATEGORIES
CREATE POLICY "categories: admins write"
  ON public.categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. PRODUCTS
CREATE POLICY "products: admins write"
  ON public.products FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. PRODUCT IMAGES
CREATE POLICY "product_images: admins write"
  ON public.product_images FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. RESTOCK ALERTS
CREATE POLICY "restock_alerts: admins read"
  ON public.restock_alerts FOR SELECT
  USING (public.is_admin());

-- 6. ORDERS
CREATE POLICY "orders: admins manage all"
  ON public.orders FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 7. ORDER ITEMS
CREATE POLICY "order_items: admins manage all"
  ON public.order_items FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8. REVIEWS
CREATE POLICY "reviews: admins manage all"
  ON public.reviews FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 9. NOTIFICATIONS
CREATE POLICY "notifications: admins insert"
  ON public.notifications FOR INSERT
  WITH CHECK (public.is_admin());
