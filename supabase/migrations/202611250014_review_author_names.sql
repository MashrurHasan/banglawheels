-- ============================================================
-- BanglaWheels – Review Author Name Lookup (safe for guests & admins)
-- Migration: 202611250014_review_author_names.sql
-- Concern: Sprint 4 – Deliverables 12.2 / 13.1
--
-- SECURITY DEFINER function so guests and authenticated users
-- can resolve reviewer names without embedding or querying the
-- profiles table directly (reviews has no FK to profiles, and
-- profiles RLS hides other users' rows).
-- Only returns names for users who have written a review –
-- no other profile columns are exposed.
-- ============================================================

CREATE OR REPLACE FUNCTION public.review_author_names(p_user_ids uuid[])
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
  WHERE p.id = ANY(p_user_ids)
    AND EXISTS (
      SELECT 1 FROM public.reviews r
      WHERE r.user_id = p.id
    );
$$;

GRANT EXECUTE ON FUNCTION public.review_author_names(uuid[]) TO anon, authenticated;
