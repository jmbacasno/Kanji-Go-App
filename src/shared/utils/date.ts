import { Temporal } from 'temporal-polyfill';

const BARE_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Converts a Date, ISO timestamp, or YYYY-MM-DD string into a Temporal.PlainDate
 * in the user's local time zone.
 */
export function toLocalPlainDate(
  input: Date | string = new Date()
): Temporal.PlainDate {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (BARE_DATE_RE.test(trimmed)) {
      try {
        return Temporal.PlainDate.from(trimmed);
      } catch {
        // Fall through to current local date.
      }
    } else {
      try {
        return Temporal.Instant.from(trimmed)
          .toZonedDateTimeISO(Temporal.Now.timeZoneId())
          .toPlainDate();
      } catch {
        const parsed = new Date(trimmed);
        if (!Number.isNaN(parsed.getTime())) {
          return Temporal.Instant.fromEpochMilliseconds(parsed.getTime())
            .toZonedDateTimeISO(Temporal.Now.timeZoneId())
            .toPlainDate();
        }
      }
    }
  } else if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return Temporal.Instant.fromEpochMilliseconds(input.getTime())
      .toZonedDateTimeISO(Temporal.Now.timeZoneId())
      .toPlainDate();
  }
  return Temporal.Now.plainDateISO();
}

/**
 * Formats a Date or date string into a local calendar key (`YYYY-MM-DD`).
 */
export function toLocalDateKey(input: Date | string = new Date()): string {
  return toLocalPlainDate(input).toString();
}

/**
 * Adds (or subtracts) whole local calendar days to a YYYY-MM-DD key, DST-safely.
 */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  return toLocalPlainDate(dateKey).add({ days: deltaDays }).toString();
}

/**
 * Returns the whole-day calendar difference (`toKey - fromKey`) in local calendar days.
 */
export function diffCalendarDays(fromKey: string, toKey: string): number {
  return toLocalPlainDate(fromKey).until(toLocalPlainDate(toKey), {
    largestUnit: 'days',
  }).days;
}

/**
 * Adds whole local calendar days and returns the ISO timestamp for local start-of-day (00:00).
 */
export function addLocalCalendarDaysIso(now: Date, days: number): string {
  const tz = Temporal.Now.timeZoneId();
  return toLocalPlainDate(now)
    .add({ days })
    .toZonedDateTime({ timeZone: tz, plainTime: '00:00:00' })
    .toInstant()
    .toString();
}

/**
 * Parses a YYYY-MM-DD calendar key into a local-midnight JS Date for Intl formatting.
 */
export function plainDateKeyToLocalDate(dateKey: string): Date {
  const plain = toLocalPlainDate(dateKey);
  return new Date(plain.year, plain.month - 1, plain.day);
}

/**
 * Parses a date/ISO timestamp string into epoch milliseconds, or returns null
 * if missing or invalid.
 */
export function parseTimestamp(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}
