import { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, TrendingUp } from 'lucide-react';
import { JLPT_LEVELS, JOYO_KANJI_LIST } from '@/data/kanjiDataset';
import { GOAL_LABELS } from '@/data/studyGoals';
import { useFocusNow } from '@/hooks/useFocusNow';
import { computeFinishEstimate, isStreakDayActive } from '@/services/homeStats';
import { getKanjiRecord, getLocalDateKey } from '@/services/kanjiEngine';
import { useKanjiStore } from '@/store/useKanjiStore';

const HEATMAP_DAYS = 35; // 5 weeks

function getIntensityClass(activityScore: number): string {
  if (activityScore <= 0) {
    return 'bg-[#EFECE4] dark:bg-[#25231F]';
  }
  if (activityScore <= 4) {
    return 'bg-[#A92F25]/30 dark:bg-[#A92F25]/35';
  }
  if (activityScore <= 9) {
    return 'bg-[#A92F25]/65 dark:bg-[#A92F25]/65';
  }
  return 'bg-[#A92F25] dark:bg-[#D95348]';
}

interface StudyStatsSectionProps {
  remainingInGoal: number;
  totalInGoal: number;
}

export function StudyStatsSection({
  remainingInGoal,
  totalInGoal,
}: StudyStatsSectionProps) {
  const progress = useKanjiStore((s) => s.progress);
  const activityLogs = useKanjiStore((s) => s.activityLogs);
  const settings = useKanjiStore((s) => s.settings);

  const { now, todayKey } = useFocusNow();
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const heatmapDays = useMemo(() => {
    const cells: {
      dateKey: string;
      reviewedCount: number;
      learnedCount: number;
      totalActivity: number;
    }[] = [];

    for (let offset = HEATMAP_DAYS - 1; offset >= 0; offset -= 1) {
      const dt = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - offset
      );
      const key = getLocalDateKey(dt);
      const log = activityLogs[key];
      const reviewedCount = log?.reviewedCount ?? 0;
      const learnedCount = log?.learnedCount ?? 0;
      cells.push({
        dateKey: key,
        reviewedCount,
        learnedCount,
        totalActivity: reviewedCount + learnedCount,
      });
    }
    return cells;
  }, [activityLogs, now]);

  const totalReviews = useMemo(
    () =>
      Object.values(activityLogs).reduce(
        (sum, log) => sum + log.reviewedCount,
        0
      ),
    [activityLogs]
  );

  const activeDaysTotal = useMemo(
    () => Object.values(activityLogs).filter(isStreakDayActive).length,
    [activityLogs]
  );

  const levelBreakdown = useMemo(
    () =>
      JLPT_LEVELS.map((level) => {
        const subset = JOYO_KANJI_LIST.filter((k) => k.jlptLevel === level);
        let mastered = 0;
        let learning = 0;
        let statusNew = 0;
        for (const k of subset) {
          const st = getKanjiRecord(progress, k.id).status;
          if (st === 'mastered') mastered += 1;
          else if (st === 'learning') learning += 1;
          else statusNew += 1;
        }
        const pct =
          subset.length > 0 ? Math.round((mastered / subset.length) * 100) : 0;
        return { level, total: subset.length, mastered, learning, statusNew, pct };
      }).filter((item) => item.total > 0),
    [progress]
  );

  const estimate = useMemo(
    () =>
      computeFinishEstimate({
        remainingKanji: remainingInGoal,
        activityLogs,
        dailyTarget: settings.dailyTarget,
        now,
      }),
    [remainingInGoal, activityLogs, settings.dailyTarget, now]
  );

  const selectedDayLog = activityLogs[selectedDateKey] ?? {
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
      {/* Mobile toggle button */}
      <div className="md:hidden">
        <button
          type="button"
          aria-expanded={mobileExpanded}
          aria-controls="study-stats-content"
          onClick={() => setMobileExpanded((prev) => !prev)}
          className="w-full min-h-[48px] px-4 rounded-[6px] border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-sm font-medium text-[#1F1D1B] dark:text-[#F3EFE6] flex items-center justify-between gap-2 hover:bg-[#FAF8F4] dark:hover:bg-[#24221E] transition-colors"
        >
          <span>{mobileExpanded ? 'Hide stats' : 'Show more stats'}</span>
          {mobileExpanded ? (
            <ChevronUp className="w-4 h-4 text-[#5E5A52]" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#5E5A52]" aria-hidden="true" />
          )}
        </button>
      </div>

      <div
        id="study-stats-content"
        className={`${
          mobileExpanded ? 'grid' : 'hidden md:grid'
        } grid-cols-1 md:grid-cols-2 gap-5 items-stretch`}
      >
        {/* 5-Week Activity Heatmap */}
        <div className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1F1D1B] dark:text-[#F3EFE6]">
                5-Week Activity
              </h2>
              <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                {activeDaysTotal} active {activeDaysTotal === 1 ? 'day' : 'days'} logged · Tap a day to inspect
              </p>
            </div>
            <div className="font-mono text-xs tabular-nums text-[#5E5A52] dark:text-[#A39E93]">
              {selectedDayLog.dateKey} · {selectedDayLog.reviewedCount} rev ·{' '}
              {selectedDayLog.learnedCount} new
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div
              role="grid"
              aria-label="5-week study activity heatmap"
              className="grid grid-flow-col grid-rows-7 gap-2 w-max"
            >
              {heatmapDays.map((cell) => {
                const isSelected = cell.dateKey === selectedDateKey;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    title={`${cell.dateKey}: ${cell.reviewedCount} reviews, ${cell.learnedCount} learned`}
                    aria-label={`${cell.dateKey}: ${cell.reviewedCount} reviews, ${cell.learnedCount} learned`}
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-[4px] transition-transform ${getIntensityClass(
                      cell.totalActivity
                    )} ${
                      isSelected
                        ? 'ring-2 ring-[#1F1D1B] dark:ring-[#F3EFE6]'
                        : ''
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E1D8] dark:border-[#2C2A25]">
            <div className="inline-flex items-center gap-2 text-xs text-[#5E5A52] dark:text-[#A39E93]">
              <TrendingUp
                className="w-3.5 h-3.5 text-[#23406B] dark:text-[#6D94CE]"
                aria-hidden="true"
              />
              <span>Total reviews:</span>
              <span className="font-mono font-semibold tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]">
                {totalReviews}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-[#5E5A52] dark:text-[#A39E93]">
              <span>Less</span>
              <span className="w-3 h-3 rounded-xs bg-[#EFECE4] dark:bg-[#25231F]" />
              <span className="w-3 h-3 rounded-xs bg-[#A92F25]/30" />
              <span className="w-3 h-3 rounded-xs bg-[#A92F25]/65" />
              <span className="w-3 h-3 rounded-xs bg-[#A92F25]" />
              <span>More</span>
            </div>
          </div>
        </div>

        {/* Progress by Level + Estimated Finish Date */}
        <div className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1F1D1B] dark:text-[#F3EFE6]">
              Progress by Level
            </h2>

            <div className="space-y-3.5">
              {levelBreakdown.map((item) => (
                <div key={item.level} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold text-[#1F1D1B] dark:text-[#F3EFE6]">
                      JLPT {item.level}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#5E5A52] dark:text-[#A39E93]">
                      {item.mastered}/{item.total} mastered ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#EFECE4] dark:bg-[#2C2A25] rounded-full overflow-hidden flex">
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

          <div className="pt-4 border-t border-[#E5E1D8] dark:border-[#2C2A25] flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                Estimated Finish Date ({GOAL_LABELS[settings.goalType]})
              </div>

              {estimate.status === 'completed' && (
                <>
                  <div className="font-mono text-lg font-semibold tabular-nums text-[#4C6632] dark:text-[#57B389]">
                    {estimate.finishDateLabel}
                  </div>
                  <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                    All {totalInGoal} kanji in your goal mastered
                  </p>
                </>
              )}

              {estimate.status === 'insufficient-data' && (
                <>
                  <div className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3EFE6]">
                    {estimate.message}
                  </div>
                  <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                    {estimate.activeDays} / 7 active days recorded ·{' '}
                    {estimate.remaining} kanji remaining
                  </p>
                </>
              )}

              {estimate.status === 'estimated' && (
                <>
                  <div className="font-mono text-lg font-semibold tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]">
                    {estimate.finishDateLabel}
                  </div>
                  <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                    {estimate.remaining} remaining · ~{estimate.daysLeft}{' '}
                    {estimate.daysLeft === 1 ? 'day' : 'days'} at your pace
                  </p>
                </>
              )}
            </div>

            <Calendar
              className="w-4 h-4 text-[#4C6632] dark:text-[#57B389] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
