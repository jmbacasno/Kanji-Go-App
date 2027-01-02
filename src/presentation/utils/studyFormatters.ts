import {
  addDaysToDateKey,
  plainDateKeyToLocalDate,
  toLocalDateKey,
} from '@/shared/utils/date';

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

export function formatDurationMinutes(minutes: number): string {
  const safeMinutes = Math.max(1, Math.round(minutes));
  if (safeMinutes < 60) {
    return `${safeMinutes}m`;
  }
  if (safeMinutes < 1440) {
    const hours = Math.round(safeMinutes / 60);
    return `${hours}h`;
  }
  return formatIntervalDays(safeMinutes / 1440);
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  const totalSeconds = ms / 1000;
  if (totalSeconds < 10) {
    return `${totalSeconds.toFixed(1).replace(/\.0$/, '')}s`;
  }
  const roundedSeconds = Math.round(totalSeconds);
  if (roundedSeconds < 60) {
    return `${roundedSeconds}s`;
  }
  const minutes = Math.floor(roundedSeconds / 60);
  const seconds = roundedSeconds % 60;
  if (minutes < 60) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

export function formatReviewDateLabel(
  dateKey: string | null,
  now: Date = new Date()
): string | null {
  if (!dateKey) return null;
  const todayKey = toLocalDateKey(now);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  const formatted = plainDateKeyToLocalDate(dateKey).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: dateKey.slice(0, 4) !== todayKey.slice(0, 4) ? 'numeric' : undefined,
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
  return plainDateKeyToLocalDate(targetDateKey).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
