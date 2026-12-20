import { toLocalDateKey } from '@/presentation/utils/dateKey';

export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function formatIntervalDays(days: number): string {
  const safeDays = Math.max(1, Math.round(days));
  if (safeDays < 30) {
    return `${safeDays}d`;
  }
  if (safeDays < 365) {
    const months = Math.round((safeDays / 30) * 10) / 10;
    return `${String(months).replace(/\.0$/, '')}mo`;
  }
  const years = Math.round((safeDays / 365) * 10) / 10;
  return `${String(years).replace(/\.0$/, '')}y`;
}

export function formatReviewDateLabel(
  dateKey: string | null,
  now: Date = new Date()
): string | null {
  if (!dateKey) return null;
  const todayKey = toLocalDateKey(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowKey = toLocalDateKey(tomorrow);

  const [y, m, d] = dateKey.split('-').map(Number);
  const formatted = new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: y !== now.getFullYear() ? 'numeric' : undefined,
  });

  if (dateKey <= todayKey) return `Today (${formatted})`;
  if (dateKey === tomorrowKey) return `Tomorrow (${formatted})`;
  return formatted;
}

export function estimateReviewMinutesLabel(cardCount: number): string {
  if (cardCount <= 0) return '0 min';
  const seconds = cardCount * 20;
  if (seconds < 60) return '< 1 min';
  const mins = Math.ceil(seconds / 60);
  return `~${mins} min`;
}

export function formatFinishEstimateDate(targetDateKey: string): string {
  const [y, m, d] = targetDateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
