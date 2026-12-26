import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Calendar, ChevronDown, ChevronUp, TrendingUp } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  ScrollArea,
} from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppBootstrap } from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useFocusNow } from '@/presentation/hooks/useFocusNow';
import { GOAL_LABELS } from '@/presentation/utils/goalUi';
import { formatFinishEstimateDate } from '@/presentation/utils/studyFormatters';

function getIntensityClass(activityScore: number): string {
  if (activityScore <= 0) {
    return 'bg-muted hover:bg-muted/80 data-hovered:bg-muted/80';
  }
  if (activityScore <= 4) {
    return 'bg-[#A92F25]/30 hover:bg-[#A92F25]/40 data-hovered:bg-[#A92F25]/40';
  }
  if (activityScore <= 9) {
    return 'bg-[#A92F25]/65 hover:bg-[#A92F25]/75 data-hovered:bg-[#A92F25]/75';
  }
  return 'bg-[#A92F25] hover:bg-[#A92F25]/90 data-hovered:bg-[#A92F25]/90 dark:bg-[#D95348]';
}

interface StudyStatsSectionProps {
  remainingInGoal: number;
  totalInGoal: number;
}

export function StudyStatsSection({
  remainingInGoal,
  totalInGoal,
}: StudyStatsSectionProps) {
  const { studyDashboardService } = useAppServices();
  const { hydrated } = useAppBootstrap();

  const { now, todayKey } = useFocusNow();
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const statsQuery = useQuery({
    queryKey: [...queryKeys.studyStats, todayKey, remainingInGoal],
    queryFn: () => studyDashboardService.getStudyStats(now, remainingInGoal),
    enabled: hydrated,
    placeholderData: keepPreviousData,
  });

  if (!statsQuery.data) {
    return null;
  }

  const {
    heatmapDays,
    totalReviews,
    activeDaysTotal,
    levelBreakdown,
    estimate,
    goalType,
  } = statsQuery.data;

  const selectedDayLog = heatmapDays.find(
    (d) => d.dateKey === selectedDateKey
  ) ?? {
    dateKey: selectedDateKey,
    reviewedCount: 0,
    learnedCount: 0,
  };

  return (
    <section
      id="study-stats"
      aria-label="Study stats"
      className="space-y-4"
    >
      <div className="md:hidden">
        <Button
          type="button"
          variant="outline"
          aria-expanded={mobileExpanded}
          aria-controls="study-stats-content"
          onPress={() => setMobileExpanded((prev) => !prev)}
          className="w-full min-h-[48px] justify-between"
        >
          <span>{mobileExpanded ? 'Hide stats' : 'Show more stats'}</span>
          {mobileExpanded ? (
            <ChevronUp className="size-4 text-muted-foreground" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
          )}
        </Button>
      </div>

      <div
        id="study-stats-content"
        className={`${
          mobileExpanded ? 'grid' : 'hidden md:grid'
        } grid-cols-1 md:grid-cols-2 gap-5 items-stretch`}
      >
        <Card className="flex flex-col justify-between">
          <CardContent className="flex flex-col justify-between gap-4 h-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold">
                  5-Week Activity
                </h2>
                <p className="text-xs text-muted-foreground">
                  {activeDaysTotal} active {activeDaysTotal === 1 ? 'day' : 'days'} logged · Tap a day to inspect
                </p>
              </div>
              <div className="font-mono text-xs tabular-nums text-muted-foreground">
                {selectedDayLog.dateKey} · {selectedDayLog.reviewedCount} rev ·{' '}
                {selectedDayLog.learnedCount} new
              </div>
            </div>

            <ScrollArea orientation="horizontal" viewportClassName="pb-2">
              <div
                role="grid"
                aria-label="5-week study activity heatmap"
                className="grid grid-flow-col grid-rows-7 gap-2 w-max"
              >
                {heatmapDays.map((cell) => {
                  const isSelected = cell.dateKey === selectedDateKey;
                  return (
                    <Button
                      key={cell.dateKey}
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onPress={() => setSelectedDateKey(cell.dateKey)}
                      aria-label={`${cell.dateKey}: ${cell.reviewedCount} reviews, ${cell.learnedCount} learned`}
                      className={`w-6 h-6 sm:w-7 sm:h-7 p-0 rounded-[4px] ${getIntensityClass(
                        cell.totalActivity
                      )} ${isSelected ? 'ring-2 ring-foreground' : ''}`}
                    />
                  );
                })}
              </div>
            </ScrollArea>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
              <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <TrendingUp
                  className="size-3.5 text-[#23406B] dark:text-[#6D94CE]"
                  aria-hidden="true"
                />
                <span>Total reviews:</span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {totalReviews}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span>Less</span>
                <span className="w-3 h-3 rounded-xs bg-muted" />
                <span className="w-3 h-3 rounded-xs bg-[#A92F25]/30" />
                <span className="w-3 h-3 rounded-xs bg-[#A92F25]/65" />
                <span className="w-3 h-3 rounded-xs bg-[#A92F25]" />
                <span>More</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col justify-between gap-5 h-full">
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">
                Progress by Level
              </h2>

              <div className="space-y-3.5">
                {levelBreakdown.map((item) => (
                  <div key={item.level} className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <span className="font-semibold">JLPT {item.level}</span>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {item.mastered}/{item.total} mastered ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden flex">
                      <div
                        className="h-full bg-[#4C6632] dark:bg-[#57B389]"
                        style={{ width: `${(item.mastered / item.total) * 100}%` }}
                      />
                      <div
                        className="h-full bg-[#23406B] dark:bg-[#6D94CE]"
                        style={{ width: `${(item.learning / item.total) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-border flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-medium text-muted-foreground">
                  Estimated Finish Date ({GOAL_LABELS[goalType]})
                </div>

                {estimate.status === 'completed' && (
                  <>
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#4C6632] dark:text-[#57B389]">
                      Completed
                    </div>
                    <p className="text-xs text-muted-foreground">
                      All {totalInGoal} kanji in your goal mastered
                    </p>
                  </>
                )}

                {estimate.status === 'insufficient-data' && (
                  <>
                    <div className="text-sm font-semibold">
                      Keep studying to see an estimate
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {estimate.activeDays} / {estimate.minActiveDays} active days recorded ·{' '}
                      {estimate.remaining} kanji remaining
                    </p>
                  </>
                )}

                {estimate.status === 'estimated' && (
                  <>
                    <div className="font-mono text-lg font-semibold tabular-nums">
                      {formatFinishEstimateDate(estimate.targetDateKey)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {estimate.remaining} remaining · ~{estimate.daysLeft}{' '}
                      {estimate.daysLeft === 1 ? 'day' : 'days'} at your pace
                    </p>
                  </>
                )}
              </div>

              <Calendar
                className="size-4 text-[#4C6632] dark:text-[#57B389] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
