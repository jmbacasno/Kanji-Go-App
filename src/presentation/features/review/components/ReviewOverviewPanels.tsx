import { Link } from 'react-router-dom';
import { ArrowRight, BookmarkCheck, BookmarkPlus } from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type {
  ReviewForecastDay,
  StudyListBreakdown,
} from '@/domain/services/reviewScheduler';
import { KanjiLink } from '@/presentation/components/KanjiLink';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/presentation/components/ui/primitives';
import { formatIntervalDays } from '@/presentation/utils/studyFormatters';
import {
  diffCalendarDays,
  plainDateKeyToLocalDate,
  toLocalDateKey,
} from '@/shared/utils/date';

const QUEUE_PREVIEW_LIMIT = 12;

function getDueItemMeta(
  record: KanjiProgressRecord,
  todayKey: string,
  isWaiting: boolean
): { label: string; toneClass: string } {
  if (isWaiting) {
    return {
      label: 'Next batch',
      toneClass: 'text-muted-foreground',
    };
  }
  if (!record.nextReviewAt) {
    return {
      label: 'First review',
      toneClass: 'text-[#23406B] dark:text-[#6D94CE]',
    };
  }
  const dueKey = toLocalDateKey(record.nextReviewAt);
  if (dueKey < todayKey) {
    const daysOverdue = diffCalendarDays(dueKey, todayKey);
    return {
      label: `${daysOverdue}d overdue`,
      toneClass: 'text-[#A92F25] dark:text-[#F06B68]',
    };
  }
  if (record.attemptCount === 0) {
    return {
      label: 'First review',
      toneClass: 'text-[#23406B] dark:text-[#6D94CE]',
    };
  }
  return {
    label: 'Due today',
    toneClass: 'text-muted-foreground',
  };
}

interface ReviewForecastCardProps {
  forecast: ReviewForecastDay[];
}

export function ReviewForecastCard({ forecast }: ReviewForecastCardProps) {
  const totalScheduled = forecast.reduce((sum, day) => sum + day.count, 0);
  const maxCount = forecast.reduce((max, day) => Math.max(max, day.count), 0);

  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between gap-3">
        <CardTitle className="font-display text-base font-bold">
          7-day forecast
        </CardTitle>
        <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap shrink-0">
          {totalScheduled} total
        </span>
      </CardHeader>

      <CardContent>
        {totalScheduled === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            No Study List reviews scheduled over the next 7 days.
          </p>
        ) : (
          <div
            className="grid grid-cols-7 gap-2 items-end"
            role="img"
            aria-label={`7-day review forecast with ${totalScheduled} reviews scheduled`}
          >
            {forecast.map((day) => {
              const localDate = plainDateKeyToLocalDate(day.dateKey);
              const weekday = day.isToday
                ? 'Today'
                : localDate.toLocaleDateString(undefined, { weekday: 'short' });
              const dayNum = localDate.getDate();
              const heightPct =
                day.count > 0 && maxCount > 0
                  ? Math.max(12, Math.round((day.count / maxCount) * 100))
                  : 0;

              return (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center gap-1.5 min-w-0"
                  title={`${weekday} (${day.dateKey}): ${day.count} kanji`}
                >
                  <span
                    className={`font-mono text-xs tabular-nums font-semibold ${
                      day.count === 0
                        ? 'text-muted-foreground/50'
                        : day.isToday
                          ? 'text-[#A92F25] dark:text-[#F06B68]'
                          : 'text-foreground'
                    }`}
                  >
                    {day.count}
                  </span>

                  <div className="w-full h-28 flex items-end justify-center border-b border-border pb-0.5">
                    {heightPct > 0 ? (
                      <div
                        className={`w-full max-w-[28px] rounded-t-[4px] transition-all duration-200 ${
                          day.isToday
                            ? 'bg-[#A92F25] dark:bg-[#D95B55]'
                            : 'bg-[#23406B]/80 dark:bg-[#6D94CE]/80'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    ) : (
                      <div className="w-full max-w-[28px] h-[2px] rounded-full bg-border" />
                    )}
                  </div>

                  <div className="text-center leading-tight">
                    <div
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        day.isToday
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {weekday}
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-muted-foreground/80">
                      {dayNum}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface StudyListBreakdownCardProps {
  breakdown: StudyListBreakdown;
}

export function StudyListBreakdownCard({
  breakdown,
}: StudyListBreakdownCardProps) {
  const {
    total,
    overdueCount,
    dueTodayCount,
    learningCount,
    masteredCount,
    unstartedCount,
    averageIntervalDays,
  } = breakdown;

  const masteredPct = total > 0 ? (masteredCount / total) * 100 : 0;
  const learningPct = total > 0 ? (learningCount / total) * 100 : 0;
  const unstartedPct = total > 0 ? (unstartedCount / total) * 100 : 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between gap-3">
        <CardTitle className="font-display text-base font-bold">
          Study List health
        </CardTitle>
        <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap shrink-0">
          {total} saved
        </span>
      </CardHeader>

      <CardContent className="space-y-5">
        {total === 0 ? (
          <div className="space-y-2 py-2">
            <p className="text-sm text-muted-foreground">
              Add kanji to your Study List to track overdue, learning, and mastered
              progress here.
            </p>
            <Link
              to="/kanji"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#23406B] dark:text-[#6D94CE] hover:underline"
            >
              <span>Browse kanji library</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div
                className="h-2.5 w-full flex overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${masteredCount} mastered, ${learningCount} learning, ${unstartedCount} unstarted out of ${total} Study List kanji`}
              >
                {masteredPct > 0 && (
                  <div
                    className="h-full bg-[#4C6632] dark:bg-[#57B389]"
                    style={{ width: `${masteredPct}%` }}
                  />
                )}
                {learningPct > 0 && (
                  <div
                    className="h-full bg-[#23406B] dark:bg-[#6D94CE]"
                    style={{ width: `${learningPct}%` }}
                  />
                )}
                {unstartedPct > 0 && (
                  <div
                    className="h-full bg-muted-foreground/40"
                    style={{ width: `${unstartedPct}%` }}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[2px] bg-[#4C6632] dark:bg-[#57B389] shrink-0"
                  />
                  <span>Mastered</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[2px] bg-[#23406B] dark:bg-[#6D94CE] shrink-0"
                  />
                  <span>Learning</span>
                </span>
                {unstartedCount > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-[2px] bg-muted-foreground/40 shrink-0"
                    />
                    <span>New</span>
                  </span>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 pt-4 border-t border-border">
              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Overdue</dt>
                <dd
                  className={`font-mono text-2xl font-bold tabular-nums ${
                    overdueCount > 0
                      ? 'text-[#A92F25] dark:text-[#F06B68]'
                      : 'text-foreground'
                  }`}
                >
                  {overdueCount}
                </dd>
              </div>

              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Due today</dt>
                <dd className="font-mono text-2xl font-bold tabular-nums">
                  {dueTodayCount}
                </dd>
              </div>

              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Learning</dt>
                <dd className="font-mono text-2xl font-bold tabular-nums text-[#23406B] dark:text-[#6D94CE]">
                  {learningCount}
                </dd>
              </div>

              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Mastered</dt>
                <dd className="font-mono text-2xl font-bold tabular-nums text-[#4C6632] dark:text-[#57B389]">
                  {masteredCount}
                </dd>
              </div>
            </dl>

            {averageIntervalDays !== null && (
              <div className="flex items-center justify-between gap-2 pt-3 border-t border-border text-xs">
                <span className="text-muted-foreground">
                  Average review interval
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatIntervalDays(averageIntervalDays)}
                </span>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

interface ReviewQueuePreviewCardProps {
  allDueEntries: KanjiEntry[];
  dueWithinLimitCount: number;
  suggestedKanji: KanjiEntry[];
  todayKey: string;
  getProgressRecord: (character: string) => KanjiProgressRecord;
  onToggleStudyList: (character: string) => void;
}

export function ReviewQueuePreviewCard({
  allDueEntries,
  dueWithinLimitCount,
  suggestedKanji,
  todayKey,
  getProgressRecord,
  onToggleStudyList,
}: ReviewQueuePreviewCardProps) {
  const hasDue = allDueEntries.length > 0;
  const visibleDue = hasDue ? allDueEntries.slice(0, QUEUE_PREVIEW_LIMIT) : [];
  const hiddenCount = hasDue
    ? Math.max(0, allDueEntries.length - visibleDue.length)
    : 0;

  if (!hasDue && suggestedKanji.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-baseline justify-between gap-2">
        <CardTitle className="font-display text-base font-bold">
          {hasDue ? "Today's queue preview" : 'Suggested kanji to add'}
        </CardTitle>
        <span className="text-xs text-muted-foreground">
          {hasDue
            ? `${Math.min(allDueEntries.length, dueWithinLimitCount)} in this session${
                allDueEntries.length > dueWithinLimitCount
                  ? ` · ${allDueEntries.length - dueWithinLimitCount} waiting`
                  : ''
              }`
            : 'From your current study goal'}
        </span>
      </CardHeader>

      <CardContent>
        {hasDue ? (
          <div className="space-y-3">
            <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 divide-y divide-border sm:divide-y-0">
              {visibleDue.map((entry, idx) => {
                const record = getProgressRecord(entry.character);
                const isWaiting = idx >= dueWithinLimitCount;
                const dueMeta = getDueItemMeta(record, todayKey, isWaiting);
                const primaryMeaning = entry.meanings[0] ?? '';

                return (
                  <li
                    key={entry.character}
                    className="sm:border-b sm:border-border"
                  >
                    <KanjiLink
                      character={entry.character}
                      className={`flex items-center gap-3 py-3 group transition-opacity ${
                        isWaiting ? 'opacity-65 hover:opacity-100' : ''
                      }`}
                    >
                      <span className="font-display text-3xl font-bold leading-none group-hover:text-[#A92F25] dark:group-hover:text-[#F06B68] transition-colors shrink-0 w-10 text-center">
                        {entry.character}
                      </span>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-sm font-medium truncate">
                          {primaryMeaning || '—'}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap overflow-hidden">
                          {entry.level && <span>{entry.level}</span>}
                          {entry.level && <span aria-hidden="true">·</span>}
                          <span className={`font-medium ${dueMeta.toneClass}`}>
                            {dueMeta.label}
                          </span>
                        </div>
                      </div>
                    </KanjiLink>
                  </li>
                );
              })}
            </ul>

            {hiddenCount > 0 && (
              <p className="text-xs text-muted-foreground pt-1">
                +{hiddenCount} more kanji in your queue.
              </p>
            )}
          </div>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 divide-y divide-border sm:divide-y-0">
            {suggestedKanji.map((entry) => {
              const inList = getProgressRecord(entry.character).inStudyList;
              return (
                <li
                  key={entry.character}
                  className="flex items-center justify-between gap-3 py-3 sm:border-b sm:border-border"
                >
                  <KanjiLink
                    character={entry.character}
                    className="flex items-center gap-3 min-w-0 flex-1 group"
                  >
                    <span className="font-display text-3xl font-bold leading-none group-hover:text-[#A92F25] dark:group-hover:text-[#F06B68] transition-colors shrink-0 w-10 text-center">
                      {entry.character}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-medium truncate">
                        {entry.meanings.slice(0, 2).join(', ') || '—'}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
                        {entry.level && <span>{entry.level}</span>}
                        {entry.level && <span aria-hidden="true">·</span>}
                        <span className="font-mono tabular-nums">
                          {entry.strokes}{' '}
                          {entry.strokes === 1 ? 'stroke' : 'strokes'}
                        </span>
                      </div>
                    </div>
                  </KanjiLink>

                  <Button
                    type="button"
                    size="sm"
                    variant={inList ? 'secondary' : 'outline'}
                    onPress={() => onToggleStudyList(entry.character)}
                    className={`min-h-[40px] text-xs ${
                      inList
                        ? 'text-[#4C6632] dark:text-[#57B389]'
                        : 'text-[#23406B] dark:text-[#6D94CE]'
                    }`}
                  >
                    {inList ? (
                      <>
                        <BookmarkCheck className="size-3.5" aria-hidden="true" />
                        <span>Added</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="size-3.5" aria-hidden="true" />
                        <span>Study</span>
                      </>
                    )}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
