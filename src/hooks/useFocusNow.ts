import { useEffect, useState } from 'react';
import { toLocalDateKey } from '@/services/reviewScheduler';

/**
 * Provides a Date and local YYYY-MM-DD key that automatically refresh
 * whenever the app regains window focus or becomes visible.
 */
export function useFocusNow(): { now: Date; todayKey: string } {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const refresh = () => {
      setNow(new Date());
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    };

    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return {
    now,
    todayKey: toLocalDateKey(now),
  };
}
