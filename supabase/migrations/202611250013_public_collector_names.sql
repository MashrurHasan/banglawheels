-- ============================================================
-- BanglaWheels – Public Collector Name Lookup (safe for guests)
-- Migration: 202611250013_public_collector_names.sql
-- Concern: Sprint 4 – Deliverable 11.1 / 11.2
--
-- SECURITY DEFINER function so anon can resolve collector names
-- without direct access to the profiles table (which RLS hides
-- for other users).
-- Only returns names for users who own at least one PUBLIC
-- collection – no other profile data is exposed.
-- ============================================================

CREATE OR REPLACE FUNCTION public.public_collector_names(p_user_ids uuid[])
RETURNS TABLE(user_id uuid, full_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT ON (p.id)
    p.id        AS user_id,
    p.full_name AS full_name
  FROM public.profiles p
  -- Only expose names for collectors with at least one public collection
  WHERE p.id = ANY(p_user_ids)
    AND EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.user_id = p.id
        AND c.visibility = 'public'
    );
$$;

GRANT EXECUTE ON FUNCTION public.public_collector_names(uuid[]) TO anon, authenticated;
