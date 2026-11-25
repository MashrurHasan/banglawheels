-- ============================================================
-- BanglaWheels – Migration: 202611170008_collections.sql
-- Concern: Personal collection showcases & privacy controls (Deliverables 10.1, 10.2)
-- ============================================================

-- ── 1. Schema compatibility for collections ───────────────────
-- Add is_public generated column to collections if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'collections'
      AND column_name = 'is_public'
  ) THEN
    ALTER TABLE public.collections
      ADD COLUMN is_public BOOLEAN GENERATED ALWAYS AS (visibility = 'public') STORED;
  END IF;
END $$;

-- ── 2. Create showcase views for table/naming alias compatibility ─
CREATE OR REPLACE VIEW public.showcases AS
SELECT
  collection_id AS id,
  collection_id,
  user_id,
  title,
  description,
  visibility,
  (visibility = 'public') AS is_public,
  created_at,
  updated_at
FROM public.collections;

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

-- ── 3. Row Level Security policies check ───────────────────────
-- collections and collection_items RLS are already enabled in init.sql.
-- Ensure public showcases and their items are readable by all (anon & authenticated).
DROP POLICY IF EXISTS "collections: guests read public" ON public.collections;
CREATE POLICY "collections: guests read public"
  ON public.collections FOR SELECT
  USING (visibility = 'public');

DROP POLICY IF EXISTS "collection_items: guests read public collections" ON public.collection_items;
CREATE POLICY "collection_items: guests read public collections"
  ON public.collection_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.collection_id = collection_items.collection_id
        AND c.visibility = 'public'
    )
  );

-- Owner management policies (read, insert, update, delete own showcases)
DROP POLICY IF EXISTS "collections: owner manages own" ON public.collections;
CREATE POLICY "collections: owner manages own"
  ON public.collections FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "collection_items: owner manages own" ON public.collection_items;
CREATE POLICY "collection_items: owner manages own"
  ON public.collection_items FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.collection_id = collection_items.collection_id
        AND c.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.collection_id = collection_items.collection_id
        AND c.user_id = auth.uid()
    )
  );
