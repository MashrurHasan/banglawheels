-- ============================================================
-- BanglaWheels – Migration: 202611170010_showcase_shop_items.sql
-- Concern: Showcase Shop Item Linkage (Deliverables 10.1, 10.2 extension)
-- ============================================================

-- ── 1. Ensure product_id column exists on collection_items ────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'collection_items'
      AND column_name = 'product_id'
  ) THEN
    ALTER TABLE public.collection_items
      ADD COLUMN product_id UUID REFERENCES public.products(product_id) ON DELETE SET NULL;
  END IF;
END $$;

-- ── 2. Make model_name optional for shop-linked items ─────────
ALTER TABLE public.collection_items ALTER COLUMN model_name DROP NOT NULL;

-- ── 3. Prevent duplicate shop products in the same showcase ───
CREATE UNIQUE INDEX IF NOT EXISTS idx_collection_items_unique_shop_product
  ON public.collection_items (collection_id, product_id)
  WHERE product_id IS NOT NULL;

-- ── 4. Recreate showcase_items view with updated column defs ──
CREATE OR REPLACE VIEW public.showcase_items AS
SELECT
  collection_item_id AS id,
  collection_item_id,
  collection_id,
  product_id,
  model_name,
  photo_url,
  notes,
  created_at
FROM public.collection_items;
