import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/AuthContext';

interface UseRestockAlertResult {
  isSubscribed: boolean;
  loading: boolean;
  toggle: () => Promise<void>;
}

export function useRestockAlert(productId: string): UseRestockAlertResult {
  const { user } = useAuth();
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || !productId) {
      setIsSubscribed(false);
      return;
    }

    let cancelled = false;

    const checkAlert = async () => {
      setLoading(true);
      const { data } = await supabase
        .from('restock_alerts')
        .select('alert_id')
        .eq('user_id', user.id)
        .eq('product_id', productId)
        .eq('alert_status', 'active')
        .maybeSingle();

      if (!cancelled) {
        setIsSubscribed(data !== null);
        setLoading(false);
      }
    };

    checkAlert();

    return () => {
      cancelled = true;
    };
  }, [user, productId]);

  const toggle = useCallback(async (): Promise<void> => {
    if (!user) return;

    setLoading(true);
    const { data, error } = await supabase.rpc('toggle_restock_alert', {
      p_product_id: productId,
    });

    if (!error) {
      // RPC returns 'subscribed' or 'cancelled'
      setIsSubscribed((data as unknown as string) === 'subscribed');
    }
    setLoading(false);
  }, [user, productId]);

  if (!user) {
    return { isSubscribed: false, loading: false, toggle: async () => {} };
  }

  return { isSubscribed, loading, toggle };
}
