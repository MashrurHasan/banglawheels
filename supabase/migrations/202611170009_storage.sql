-- ============================================================
-- BanglaWheels – Migration: 202611170009_storage.sql
-- Concern: Storage bucket and policies for collection photos (Deliverables 10.1, 10.2)
-- ============================================================

-- ── 1. Create the public collection-photos storage bucket ───────
INSERT INTO storage.buckets (id, name, public)
VALUES ('collection-photos', 'collection-photos', true)
ON CONFLICT (id) DO NOTHING;

-- ── 2. Storage RLS Policies ───────────────────────────────────

-- Public read: everyone can view collection photos
DROP POLICY IF EXISTS "collection photos public read" ON storage.objects;
CREATE POLICY "collection photos public read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'collection-photos');

-- Owner insert: authenticated buyer may upload only to their own user_id folder
DROP POLICY IF EXISTS "collection photos owner insert" ON storage.objects;
CREATE POLICY "collection photos owner insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'collection-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Owner update: authenticated buyer may update files only in their own folder
DROP POLICY IF EXISTS "collection photos owner update" ON storage.objects;
CREATE POLICY "collection photos owner update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'collection-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Owner delete: authenticated buyer may delete files only in their own folder
DROP POLICY IF EXISTS "collection photos owner delete" ON storage.objects;
CREATE POLICY "collection photos owner delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'collection-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
