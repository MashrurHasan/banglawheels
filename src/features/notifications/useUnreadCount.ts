import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/AuthContext';

export function useUnreadCount(): number {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setCount(0);
      return;
    }

    let cancelled = false;

    const fetchCount = async () => {
      const { count: unread } = await supabase
        .from('notifications')
        .select('notification_id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (!cancelled) {
        setCount(unread ?? 0);
      }
    };

    fetchCount();

    return () => {
      cancelled = true;
    };
  }, [user]);

  return count;
}
