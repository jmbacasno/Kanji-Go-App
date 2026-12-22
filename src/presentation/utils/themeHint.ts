import type { ThemePreference } from '@/domain/entities/settings';

export const THEME_HINT_STORAGE_KEY = 'kanji-go-theme';

/**
 * Mirrors the persisted theme from IndexedDB into localStorage solely as a
 * synchronous pre-paint boot hint read by index.html.
 */
export function writeThemeHint(theme: ThemePreference): void {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return;
    }
    if (theme === 'dark') {
      window.localStorage.setItem(THEME_HINT_STORAGE_KEY, 'dark');
    } else {
      window.localStorage.removeItem(THEME_HINT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors (e.g., restricted browsing contexts).
  }
}
