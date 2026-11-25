-- ============================================================
-- BanglaWheels – Migration: 202611170007_restock_notifications.sql
-- Concern: Restock alerts & in-app notifications (Deliverables 9.1, 9.2, 9.3)
-- ============================================================

-- ── 1. toggle_restock_alert(p_product_id UUID) ─────────────────
-- Subscribes or unsubscribes the calling buyer to restock alerts.
-- Returns 'subscribed' or 'cancelled'.
CREATE OR REPLACE FUNCTION public.toggle_restock_alert(p_product_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id  UUID := auth.uid();
  v_alert_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Look for an existing active alert
  SELECT alert_id INTO v_alert_id
  FROM public.restock_alerts
  WHERE user_id    = v_user_id
    AND product_id = p_product_id
    AND alert_status = 'active';

  IF FOUND THEN
    DELETE FROM public.restock_alerts
    WHERE alert_id = v_alert_id;
    RETURN 'cancelled';
  ELSE
    -- Upsert new active alert
    INSERT INTO public.restock_alerts (user_id, product_id, alert_status, notified_at)
    VALUES (v_user_id, p_product_id, 'active', NULL)
    ON CONFLICT (user_id, product_id)
    DO UPDATE SET alert_status = 'active', notified_at = NULL;
    RETURN 'subscribed';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.toggle_restock_alert(UUID) TO authenticated;

-- ── 2. dispatch_restock_notifications() ─────────────────────────
-- 9.2 Database trigger on products: when stock_quantity goes from 0 to > 0,
-- insert one notification row for every user subscribed to that product,
-- then mark the subscription as notified.
CREATE OR REPLACE FUNCTION public.dispatch_restock_notifications()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only trigger when stock transitions from 0 to positive
  IF OLD.stock_quantity = 0 AND NEW.stock_quantity > 0 THEN

    -- Insert in-app notifications for all active subscribers
    INSERT INTO public.notifications (user_id, notification_type, message, is_read)
    SELECT
      ra.user_id,
      'restock',
      '''' || NEW.product_name || '''' || ' is back in stock!',
      false
    FROM public.restock_alerts AS ra
    WHERE ra.product_id = NEW.product_id
      AND ra.alert_status = 'active';

    -- Mark subscriptions as notified
    UPDATE public.restock_alerts
    SET alert_status = 'notified',
        notified_at  = NOW()
    WHERE product_id  = NEW.product_id
      AND alert_status = 'active';

  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS dispatch_restock_notifications_trigger ON public.products;
CREATE TRIGGER dispatch_restock_notifications_trigger
  AFTER UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.dispatch_restock_notifications();

-- ── 3. mark_notification_read(p_notification_id UUID) ───────────
-- Marks a single notification as read for the authenticated user.
CREATE OR REPLACE FUNCTION public.mark_notification_read(p_notification_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.notifications
  SET is_read = true
  WHERE notification_id = p_notification_id
    AND user_id         = auth.uid();
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_notification_read(UUID) TO authenticated;

-- ── 4. mark_all_notifications_read() ────────────────────────────
-- Marks all unread notifications as read for the authenticated user.
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.notifications
  SET is_read = true
  WHERE user_id = auth.uid()
    AND is_read = false;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;
