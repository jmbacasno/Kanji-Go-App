import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  Flame,
  ListChecks,
  Sparkles,
  Target,
} from 'lucide-react';
import type { GoalType } from '@/domain/entities/kanji';
import {
  computeGoalProgress,
  computeStreakStats,
  getTimeGreeting,
  selectTodaysKanji,
  shouldShowBackupReminder,
} from '@/domain/services/homeStats';
import { computeBoardSummary, getKanjiRecord } from '@/domain/services/kanjiEngine';
import {
  DEFAULT_REVIEW_DAILY_LIMIT,
  computeReviewDayState,
} from '@/domain/services/reviewScheduler';
import { GOAL_LABELS } from '@/domain/services/studyGoals';
import { ExtraReviewLimitPicker } from '@/presentation/components/ExtraReviewLimitPicker';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import { StudyStatsSection } from '@/presentation/components/StudyStatsSection';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useFocusNow } from '@/presentation/hooks/useFocusNow';

function getGoalScopeCaption(goalType: GoalType): string {
  switch (goalType) {
    case 'jlpt-n4':
      return 'Cumulative: N5–N4';
    case 'jlpt-n3':
      return 'Cumulative: N5–N3';
    case 'jlpt-n2':
      return 'Cumulative: N5–N2';
    case 'jlpt-n1':
      return 'Cumulative: N5–N1';
    case 'grade-2':
      return 'Cumulative: Grades 1–2';
    case 'grade-3':
      return 'Cumulative: Grades 1–3';
    case 'grade-4':
      return 'Cumulative: Grades 1–4';
    case 'grade-5':
      return 'Cumulative: Grades 1–5';
    case 'grade-6':
      return 'Cumulative: Grades 1–6';
    case 'secondary':
      return 'Cumulative: Grades 1–Secondary';
    default:
      return 'Mastered in goal';
  }
}

export function HomePage() {
  const navigate = useNavigate();
  const { now, todayKey } = useFocusNow();
  const {
    kanjiList,
    progress,
    settings,
    activityLogs,
    setDailyKanjiPick,
    increaseTodayReviewLimit,
    updateSettings,
  } = useAppServices();
  const [showMorePicker, setShowMorePicker] = useState(false);
  const [isIncreasingLimit, setIsIncreasingLimit] = useState(false);

  const greeting = getTimeGreeting(now);
  const dailyLimit = Math.max(
    1,
    settings.dailyTarget || DEFAULT_REVIEW_DAILY_LIMIT
  );

  const summary = useMemo(
    () => computeBoardSummary(kanjiList, progress, now),
    [kanjiList, progress, now]
  );

  const reviewState = useMemo(
    () =>
      computeReviewDayState({
        allKanji: kanjiList,
        progress,
        goalType: settings.goalType,
        dailyLimit,
        dailyReviewTracker: settings.dailyReviewTracker,
        activityLogs,
        now,
      }),
    [
      kanjiList,
      progress,
      settings.goalType,
      dailyLimit,
      settings.dailyReviewTracker,
      activityLogs,
      now,
    ]
  );

  const goalStats = useMemo(
    () => computeGoalProgress(settings.goalType, kanjiList, progress),
    [settings.goalType, kanjiList, progress]
  );

  const streakStats = useMemo(
    () => computeStreakStats(activityLogs, todayKey),
    [activityLogs, todayKey]
  );

  const todaysKanji = useMemo(
    () =>
      selectTodaysKanji({
        allKanji: kanjiList,
        goalType: settings.goalType,
        progress,
        dateKey: todayKey,
        existingPick: settings.dailyKanjiPick,
      }),
    [kanjiList, settings.goalType, progress, todayKey, settings.dailyKanjiPick]
  );

  useEffect(() => {
    if (todaysKanji && settings.dailyKanjiPick?.dateKey !== todayKey) {
      void setDailyKanjiPick(todayKey, todaysKanji.id);
    }
  }, [todaysKanji, settings.dailyKanjiPick?.dateKey, todayKey, setDailyKanjiPick]);

  const showBackupReminder = useMemo(
    () =>
      shouldShowBackupReminder({
        lastBackupExportAt: settings.lastBackupExportAt,
        activityLogs,
        now,
      }),
    [settings.lastBackupExportAt, activityLogs, now]
  );

  const todaysRecord = todaysKanji
    ? getKanjiRecord(progress, todaysKanji.id)
    : null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
      {/* 1. Greeting (+ conditional backup reminder >14 days) */}
      <header className="md:col-span-2 border-b border-[#E5E1D8] dark:border-[#2C2A25] pb-5 space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
            {GOAL_LABELS[settings.goalType]} <span aria-hidden="true">·</span>{' '}
            {todayKey}
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1F1D1B] dark:text-[#F3EFE6]"
            style={{ textWrap: 'balance' }}
          >
            {greeting}
          </h1>
        </div>

        {showBackupReminder && (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[6px] border border-[#A92F25]/30 bg-[#A92F25]/8 dark:bg-[#A92F25]/15 px-4 py-3 text-sm"
          >
            <div className="flex items-start sm:items-center gap-2.5 text-[#1F1D1B] dark:text-[#F3EFE6]">
              <AlertTriangle
                className="w-4 h-4 text-[#A92F25] dark:text-[#F06B68] shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
              <span>
                Your last progress backup was over 14 days ago. Export a backup
                to keep your device data safe.
              </span>
            </div>
            <Link
              to="/settings"
              className="inline-flex items-center justify-center min-h-[48px] px-4 rounded-[6px] border border-[#A92F25]/40 bg-white dark:bg-[#1D1B18] text-xs font-semibold text-[#A92F25] dark:text-[#F06B68] hover:bg-[#FAF8F4] dark:hover:bg-[#24221E] transition-colors whitespace-nowrap shrink-0"
            >
              Export backup
            </Link>
          </div>
        )}
      </header>

      {/* 2. Due for review (mirrors Review page states) */}
      <section
        aria-label="Due for review"
        className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 flex flex-col justify-between gap-5"
      >
        {reviewState.status === 'no-started' && (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                  Due for review
                </span>
                <h2 className="font-display text-2xl font-bold text-[#1F1D1B] dark:text-[#F3EFE6]">
                  Nothing to review yet
                </h2>
              </div>
              <BookOpen
                className="w-5 h-5 text-[#23406B] dark:text-[#6D94CE] shrink-0"
                aria-hidden="true"
              />
            </div>

            <div className="space-y-3">
              <p className="text-xs text-[#5E5A52] dark:text-[#A39E93] leading-relaxed">
                Study a new kanji and mark it Learning to review it today.
              </p>
              {reviewState.nextNewKanji && (
                <Link
                  to={`/kanji/${reviewState.nextNewKanji.id}`}
                  className="w-full min-h-[48px] px-5 rounded-[6px] bg-[#A92F25] hover:bg-[#8E261E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Study a new kanji</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </>
        )}

        {reviewState.status === 'reviews-available' && (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                  Due for review
                </span>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-4xl font-bold tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]">
                    {reviewState.dueWithinLimitCount}
                  </span>
                  <span className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
                    kanji
                  </span>
                </div>
              </div>

              <BookOpenCheck
                className="w-5 h-5 text-[#A92F25] dark:text-[#F06B68] shrink-0"
                aria-hidden="true"
              />
            </div>

            <div className="space-y-3">
              <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                {reviewState.reviewedTodayCount > 0 || reviewState.extraLimit > 0
                  ? `${reviewState.reviewedTodayCount}/${reviewState.effectiveDailyLimit} reviewed today${
                      reviewState.extraLimit > 0
                        ? ` (+${reviewState.extraLimit} extra)`
                        : ''
                    } · ${reviewState.dueWithinLimitCount} left.`
                  : 'Review due kanji now to lock in intervals and keep your streak moving.'}
              </p>
              <Link
                to="/review"
                className="w-full min-h-[48px] px-5 rounded-[6px] bg-[#A92F25] hover:bg-[#8E261E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Start review</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </>
        )}

        {reviewState.status === 'daily-goal-done' && (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                  Due for review
                </span>
                <h2 className="font-display text-2xl font-bold text-[#1F1D1B] dark:text-[#F3EFE6]">
                  Daily goal done
                </h2>
              </div>
              <Award
                className="w-5 h-5 text-[#4C6632] dark:text-[#57B389] shrink-0"
                aria-hidden="true"
              />
            </div>

            <div className="space-y-3">
              <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                <span className="font-mono font-semibold tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]">
                  {reviewState.reviewedTodayCount}
                </span>{' '}
                reviewed today
                {reviewState.extraLimit > 0
                  ? ` (+${reviewState.extraLimit} extra)`
                  : ''}{' '}
                ·{' '}
                <span className="font-mono font-semibold tabular-nums text-[#A92F25] dark:text-[#F06B68]">
                  {reviewState.waitingCount}
                </span>{' '}
                waiting
              </p>

              {showMorePicker ? (
                <ExtraReviewLimitPicker
                  key={`${reviewState.dailyLimit}-${reviewState.waitingCount}`}
                  compact
                  dailyLimit={reviewState.dailyLimit}
                  waitingCount={reviewState.waitingCount}
                  isBusy={isIncreasingLimit}
                  onCancel={() => setShowMorePicker(false)}
                  onConfirm={(amount) => {
                    if (isIncreasingLimit) return;
                    setIsIncreasingLimit(true);
                    void increaseTodayReviewLimit(amount)
                      .then(() => {
                        setShowMorePicker(false);
                        navigate('/review?mode=more');
                      })
                      .finally(() => {
                        setIsIncreasingLimit(false);
                      });
                  }}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowMorePicker(true)}
                    className="min-h-[48px] px-4 rounded-[6px] bg-[#A92F25] hover:bg-[#8E261E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Review more</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <Link
                    to="/quiz"
                    className="min-h-[48px] px-4 rounded-[6px] border border-[#23406B]/40 text-[#23406B] dark:text-[#6D94CE] hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <ListChecks className="w-4 h-4" aria-hidden="true" />
                    <span>Practice quiz</span>
                  </Link>
                </div>
              )}
            </div>
          </>
        )}

        {reviewState.status === 'all-caught-up' && (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#4C6632] dark:text-[#57B389]">
                  お疲れさま
                </span>
                <h2 className="font-display text-2xl font-bold text-[#1F1D1B] dark:text-[#F3EFE6]">
                  All caught up for today
                </h2>
              </div>
              <CheckCircle2
                className="w-5 h-5 text-[#4C6632] dark:text-[#57B389] shrink-0"
                aria-hidden="true"
              />
            </div>

            <div className="space-y-3">
              <p className="text-xs text-[#5E5A52] dark:text-[#A39E93] leading-relaxed">
                Reviewed today:{' '}
                <span className="font-mono font-semibold tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]">
                  {reviewState.reviewedTodayCount}
                </span>{' '}
                <span aria-hidden="true">·</span> Next review:{' '}
                <span className="font-mono font-semibold tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]">
                  {reviewState.nextReviewDateLabel ?? 'None scheduled'}
                </span>
                {reviewState.nextReviewCount > 0 && (
                  <span className="font-mono tabular-nums">
                    {' '}
                    ({reviewState.nextReviewCount})
                  </span>
                )}
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {reviewState.nextNewKanji && (
                  <Link
                    to={`/kanji/${reviewState.nextNewKanji.id}`}
                    className="flex-1 min-h-[48px] px-4 rounded-[6px] bg-[#A92F25] hover:bg-[#8E261E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Study a new kanji</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                )}
                <Link
                  to="/quiz"
                  className="flex-1 min-h-[48px] px-4 rounded-[6px] border border-[#23406B]/40 text-[#23406B] dark:text-[#6D94CE] hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <ListChecks className="w-4 h-4" aria-hidden="true" />
                  <span>Practice quiz</span>
                </Link>
              </div>
            </div>
          </>
        )}
      </section>

      {/* 3. Goal progress beside current streak */}
      <section
        aria-label="Goal progress and current streak"
        className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 flex flex-col justify-between gap-5"
      >
        <div className="grid grid-cols-2 gap-4 items-start">
          <div className="space-y-2 pr-2 border-r border-[#E5E1D8] dark:border-[#2C2A25]">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
              <Target
                className="w-3.5 h-3.5 text-[#23406B] dark:text-[#6D94CE] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{GOAL_LABELS[settings.goalType]}</span>
            </div>

            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]">
                {goalStats.mastered}/{goalStats.total}
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-[#4C6632] dark:text-[#57B389]">
                {goalStats.percentage}%
              </span>
            </div>

            <div className="h-2 w-full bg-[#EFECE4] dark:bg-[#2C2A25] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4C6632] dark:bg-[#57B389] transition-all duration-200"
                style={{ width: `${goalStats.percentage}%` }}
              />
            </div>

            <p className="text-[11px] text-[#5E5A52] dark:text-[#A39E93]">
              {getGoalScopeCaption(settings.goalType)}
            </p>
          </div>

          <div className="space-y-2 pl-1">
            <div className="flex items-center justify-between gap-1 text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
              <span>Current streak</span>
              <Flame
                className={`w-4 h-4 shrink-0 ${
                  streakStats.streakDays > 0
                    ? 'text-[#A92F25] dark:text-[#F06B68]'
                    : 'text-[#8C867B]'
                }`}
                aria-hidden="true"
              />
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]">
                {streakStats.streakDays}
              </span>
              <span className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                {streakStats.streakDays === 1 ? 'day' : 'days'}
              </span>
            </div>

            <p className="text-[11px] text-[#5E5A52] dark:text-[#A39E93] leading-snug">
              {streakStats.studiedToday
                ? 'Active today — streak counted.'
                : 'Complete 1 review or study 1 new kanji today.'}
            </p>
          </div>
        </div>

        {goalStats.isComplete && (
          <div className="pt-4 border-t border-[#E5E1D8] dark:border-[#2C2A25] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#1F1D1B] dark:text-[#F3EFE6] space-y-0.5">
              <div className="font-semibold text-[#4C6632] dark:text-[#57B389]">
                Congratulations! You mastered all {goalStats.total} kanji in{' '}
                {GOAL_LABELS[settings.goalType]}.
              </div>
              {goalStats.nextGoalId ? (
                <div className="text-[#5E5A52] dark:text-[#A39E93]">
                  Ready for the next step? Try {GOAL_LABELS[goalStats.nextGoalId]}.
                </div>
              ) : (
                <div className="text-[#5E5A52] dark:text-[#A39E93]">
                  Amazing work — every available goal is complete!
                </div>
              )}
            </div>

            {goalStats.nextGoalId && (
              <button
                type="button"
                onClick={() => {
                  if (goalStats.nextGoalId) {
                    void updateSettings({ goalType: goalStats.nextGoalId });
                  }
                }}
                className="min-h-[48px] px-4 rounded-[6px] bg-[#4C6632] hover:bg-[#3D5228] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                Start {GOAL_LABELS[goalStats.nextGoalId]}
              </button>
            )}
          </div>
        )}
      </section>

      {/* 4. Today's kanji */}
      <section
        aria-label="Today's kanji"
        className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 flex flex-col justify-between gap-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
            <Sparkles className="w-3.5 h-3.5 text-[#A92F25]" aria-hidden="true" />
            <span>Today&apos;s kanji</span>
          </div>
          {todaysRecord && <StatusIndicator status={todaysRecord.status} />}
        </div>

        {todaysKanji ? (
          <>
            <div className="flex items-center gap-5">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl border border-[#E5E1D8] dark:border-[#2C2A25] bg-[#F7F3EA] dark:bg-[#141311] flex items-center justify-center font-display text-5xl sm:text-6xl font-bold text-[#1F1D1B] dark:text-[#F3EFE6] shrink-0">
                {todaysKanji.character}
              </div>

              <div className="space-y-1.5 min-w-0">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1F1D1B] dark:text-[#F3EFE6] truncate">
                  {todaysKanji.meanings.join(' / ')}
                </h2>
                <p className="text-sm text-[#1F1D1B] dark:text-[#F3EFE6]">
                  On: {todaysKanji.onyomi.join('、') || '—'}
                </p>
                <p className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
                  Kun: {todaysKanji.kunyomi.join('、') || '—'}
                </p>
              </div>
            </div>

            <Link
              to={`/kanji/${todaysKanji.id}`}
              className="w-full min-h-[48px] px-5 rounded-[6px] bg-[#23406B] hover:bg-[#1B3356] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Study</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </>
        ) : (
          <p className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
            No kanji available in your dataset yet.
          </p>
        )}
      </section>

      {/* 5. Study List */}
      <section
        aria-label="Study List"
        className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 flex flex-col justify-between gap-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
              Study List
            </span>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]">
                {summary.studyListCount}
              </span>
              <span className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
                kanji saved
              </span>
            </div>
          </div>

          <Bookmark
            className="w-5 h-5 text-[#23406B] dark:text-[#6D94CE] shrink-0"
            aria-hidden="true"
          />
        </div>

        <p className="text-xs text-[#5E5A52] dark:text-[#A39E93] leading-relaxed">
          {summary.studyListCount === 0
            ? 'Your Study List is empty. Save kanji from Kanji Detail or Text Scanner to focus on them here.'
            : 'Focus on your bookmarked kanji in the Library or run a quick practice quiz.'}
        </p>

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              to="/library?filter=study-list"
              className="min-h-[48px] px-4 rounded-[6px] border border-[#D8D2C5] dark:border-[#2C2A25] hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] text-sm font-semibold text-[#1F1D1B] dark:text-[#F3EFE6] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Open list</span>
            </Link>

            <Link
              to={summary.studyListCount > 0 ? '/quiz?pool=study-list' : '/quiz'}
              className="min-h-[48px] px-4 rounded-[6px] bg-[#1F1D1B] hover:bg-[#33302D] dark:bg-[#F3EFE6] dark:hover:bg-[#E0DCD2] text-white dark:text-[#1F1D1B] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ListChecks className="w-4 h-4" aria-hidden="true" />
              <span>Practice quiz</span>
            </Link>
          </div>

          <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            Quizzes don&apos;t affect your progress.
          </p>
        </div>
      </section>

      {/* 6. Stats */}
      <div className="md:col-span-2">
        <StudyStatsSection
          remainingInGoal={Math.max(0, goalStats.total - goalStats.mastered)}
          totalInGoal={goalStats.total}
        />
      </div>
    </div>
  );
}
