import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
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
import { KanjiLink } from '@/presentation/components/KanjiLink';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import { StudyStatsSection } from '@/presentation/features/home/components/StudyStatsSection';
import {
  Button,
  Card,
  CardContent,
  buttonVariants,
} from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import {
  useUpdateUser,
  useUserQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useFocusNow } from '@/presentation/hooks/useFocusNow';
import { GOAL_LABELS, getGoalScopeCaption } from '@/presentation/utils/goalUi';
import {
  formatReviewDateLabel,
  getTimeGreeting,
} from '@/presentation/utils/studyFormatters';

export function HomePage() {
  const { now, todayKey } = useFocusNow();
  const { studyDashboardService, reviewService } = useAppServices();
  const { hydrated, user } = useUserQuery();
  const { mutateAsync: updateUser } = useUpdateUser();

  const greeting = getTimeGreeting(now);
  const displayName = user.displayName.trim();

  const overviewQuery = useQuery({
    queryKey: [...queryKeys.homeOverview, todayKey],
    queryFn: () => studyDashboardService.getHomeOverview(now),
    enabled: hydrated,
    placeholderData: keepPreviousData,
  });

  const reviewQuery = useQuery({
    queryKey: [...queryKeys.reviewDayState, todayKey],
    queryFn: () => reviewService.getReviewDayState(now),
    enabled: hydrated,
    placeholderData: keepPreviousData,
  });

  const todaysKanji = overviewQuery.data?.todaysKanji ?? null;

  if (!overviewQuery.data || !reviewQuery.data) {
    return (
      <Card>
        <CardContent className="p-10 text-center text-base text-on-surface-subtle">
          Loading dashboard...
        </CardContent>
      </Card>
    );
  }

  const reviewState = reviewQuery.data;
  const { summary, goalStats, streakStats, todaysKanjiStatus, showBackupReminder } =
    overviewQuery.data;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
      {/* 1. Greeting (+ conditional backup reminder >14 days) */}
      <header className="md:col-span-2 border-b border-outline-subtle pb-5 space-y-4">
        <div className="space-y-1">
          <p className="text-sm font-medium text-on-surface-subtle">
            {GOAL_LABELS[user.goalType]} <span aria-hidden="true">·</span>{' '}
            {todayKey}
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-on-surface"
            style={{ textWrap: 'balance' }}
          >
            {displayName ? `${greeting}, ${displayName}` : greeting}
          </h1>
        </div>

        {showBackupReminder && (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-base"
          >
            <div className="flex items-start sm:items-center gap-2.5 text-on-surface">
              <AlertTriangle
                className="w-4 h-4 text-danger shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
              <span>
                Your last progress backup was over 14 days ago. Export a backup
                to keep your device data safe.
              </span>
            </div>
            <Link
              to="/settings"
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'min-h-[48px] px-4 border-danger/40 text-sm font-semibold text-danger hover:bg-surface-high whitespace-nowrap shrink-0'
              )}
            >
              Export backup
            </Link>
          </div>
        )}
      </header>

      {/* 2. Due for review (mirrors Review page states) */}
      <Card
        aria-label="Due for review"
        className="flex flex-col justify-between gap-5 py-6"
      >
        <CardContent className="flex-1 flex flex-col justify-between gap-5">
          {reviewState.status === 'no-started' && (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-sm font-medium text-on-surface-subtle">
                    Due for review
                  </span>
                  <h2 className="font-display text-2xl font-bold text-on-surface">
                    Nothing to review yet
                  </h2>
                </div>
                <BookOpen
                  className="w-5 h-5 text-info shrink-0"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-3">
                <p className="text-sm text-on-surface-subtle leading-relaxed">
                  Add a kanji to your Study List to mark it Learning and queue it
                  for review.
                </p>
                {reviewState.nextNewKanji && (
                  <KanjiLink
                    character={reviewState.nextNewKanji.character}
                    className={cn(
                      buttonVariants({ size: 'lg' }),
                      'w-full min-h-[48px] bg-[#A92F25] hover:bg-[#8E261E] text-white font-semibold'
                    )}
                  >
                    <span>Study a new kanji</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </KanjiLink>
                )}
              </div>
            </>
          )}

          {reviewState.status === 'reviews-available' && (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-sm font-medium text-on-surface-subtle">
                    Due for review
                  </span>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-4xl font-bold tabular-nums text-on-surface">
                      {reviewState.dueWithinLimitCount}
                    </span>
                    <span className="text-base text-on-surface-subtle">
                      kanji
                    </span>
                  </div>
                </div>

                <BookOpenCheck
                  className="w-5 h-5 text-danger shrink-0"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-3">
                <p className="text-sm text-on-surface-subtle">
                  {reviewState.reviewedTodayCount > 0
                    ? `${reviewState.reviewedTodayCount}/${reviewState.dailyLimit} reviewed today · ${reviewState.dueWithinLimitCount} left.`
                    : 'Review due kanji now to lock in intervals and keep your streak moving.'}
                </p>
                <Link
                  to="/review"
                  className={cn(
                    buttonVariants({ size: 'lg' }),
                    'w-full min-h-[48px] bg-[#A92F25] hover:bg-[#8E261E] text-white font-semibold'
                  )}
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
                  <span className="text-sm font-medium text-on-surface-subtle">
                    Due for review
                  </span>
                  <h2 className="font-display text-2xl font-bold text-on-surface">
                    Daily goal done
                  </h2>
                </div>
                <Award
                  className="w-5 h-5 text-success shrink-0"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-3">
                <p className="text-sm text-on-surface-subtle">
                  <span className="font-mono font-semibold tabular-nums text-on-surface">
                    {reviewState.reviewedTodayCount}
                  </span>{' '}
                  reviewed today ·{' '}
                  <span className="font-mono font-semibold tabular-nums text-danger">
                    {reviewState.waitingCount}
                  </span>{' '}
                  waiting for tomorrow
                </p>

                <Link
                  to="/quiz"
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'lg' }),
                    'w-full min-h-[48px] border-info/40 text-info font-semibold'
                  )}
                >
                  <ListChecks className="w-4 h-4" aria-hidden="true" />
                  <span>Practice quiz</span>
                </Link>
              </div>
            </>
          )}

          {reviewState.status === 'all-caught-up' && (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-sm font-medium text-success">
                    お疲れさま
                  </span>
                  <h2 className="font-display text-2xl font-bold text-on-surface">
                    All caught up for today
                  </h2>
                </div>
                <CheckCircle2
                  className="w-5 h-5 text-success shrink-0"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-3">
                <p className="text-sm text-on-surface-subtle leading-relaxed">
                  Reviewed today:{' '}
                  <span className="font-mono font-semibold tabular-nums text-on-surface">
                    {reviewState.reviewedTodayCount}
                  </span>{' '}
                  <span aria-hidden="true">·</span> Next review:{' '}
                  <span className="font-mono font-semibold tabular-nums text-on-surface">
                    {formatReviewDateLabel(reviewState.nextReviewDateKey, now) ??
                      'None scheduled'}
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
                    <KanjiLink
                      character={reviewState.nextNewKanji.character}
                      className={cn(
                        buttonVariants({ size: 'lg' }),
                        'flex-1 min-h-[48px] bg-[#A92F25] hover:bg-[#8E261E] text-white font-semibold'
                      )}
                    >
                      <span>Study a new kanji</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </KanjiLink>
                  )}
                  <Link
                    to="/quiz"
                    className={cn(
                      buttonVariants({ variant: 'outline', size: 'lg' }),
                      'flex-1 min-h-[48px] border-info/40 text-info font-semibold'
                    )}
                  >
                    <ListChecks className="w-4 h-4" aria-hidden="true" />
                    <span>Practice quiz</span>
                  </Link>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* 3. Goal progress beside current streak */}
      <Card
        aria-label="Goal progress and current streak"
        className="flex flex-col justify-between gap-5 py-6"
      >
        <CardContent className="flex-1 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-2 gap-4 items-start">
            <div className="space-y-2 pr-2 border-r border-outline-subtle">
              <div className="flex items-center gap-1.5 text-sm font-medium text-on-surface-subtle">
                <Target
                  className="w-3.5 h-3.5 text-info shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{GOAL_LABELS[user.goalType]}</span>
              </div>

              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-on-surface">
                  {goalStats.mastered}/{goalStats.total}
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-success">
                  {goalStats.percentage}%
                </span>
              </div>

              <div className="h-2 w-full bg-surface-high rounded-full overflow-hidden">
                <div
                  className="h-full bg-success transition-all duration-200"
                  style={{ width: `${goalStats.percentage}%` }}
                />
              </div>

              <p className="text-xs text-on-surface-subtle">
                {getGoalScopeCaption(user.goalType)}
              </p>
            </div>

            <div className="space-y-2 pl-1">
              <div className="flex items-center justify-between gap-1 text-sm font-medium text-on-surface-subtle">
                <span>Current streak</span>
                <Flame
                  className={`w-4 h-4 shrink-0 ${
                    streakStats.streakDays > 0
                      ? 'text-danger'
                      : 'text-on-surface-subtle'
                  }`}
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-on-surface">
                  {streakStats.streakDays}
                </span>
                <span className="text-sm text-on-surface-subtle">
                  {streakStats.streakDays === 1 ? 'day' : 'days'}
                </span>
              </div>

              <p className="text-xs text-on-surface-subtle leading-snug">
                {streakStats.studiedToday
                  ? 'Active today — streak counted.'
                  : 'Complete 1 review or quiz question today.'}
              </p>
            </div>
          </div>

          {goalStats.isComplete && (
            <div className="pt-4 border-t border-outline-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-on-surface space-y-0.5">
                <div className="font-semibold text-success">
                  Congratulations! You mastered all {goalStats.total} kanji in{' '}
                  {GOAL_LABELS[user.goalType]}.
                </div>
                {goalStats.nextGoalId ? (
                  <div className="text-on-surface-subtle">
                    Ready for the next step? Try {GOAL_LABELS[goalStats.nextGoalId]}.
                  </div>
                ) : (
                  <div className="text-on-surface-subtle">
                    Amazing work — every available goal is complete!
                  </div>
                )}
              </div>

              {goalStats.nextGoalId && (
                <Button
                  size="lg"
                  onPress={() => {
                    if (goalStats.nextGoalId) {
                      void updateUser({ goalType: goalStats.nextGoalId });
                    }
                  }}
                  className="min-h-[48px] bg-[#4C6632] hover:bg-[#3D5228] text-white text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  Start {GOAL_LABELS[goalStats.nextGoalId]}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 4. Today's kanji */}
      <Card
        aria-label="Today's kanji"
        className="flex flex-col justify-between gap-5 py-6"
      >
        <CardContent className="flex-1 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-subtle">
              <Sparkles className="w-3.5 h-3.5 text-[#A92F25]" aria-hidden="true" />
              <span>Today&apos;s kanji</span>
            </div>
            {todaysKanjiStatus && <StatusIndicator status={todaysKanjiStatus} />}
          </div>

          {todaysKanji ? (
            <>
              <div className="flex items-center gap-5">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl border border-outline-subtle bg-surface-high/60 flex items-center justify-center font-display text-5xl sm:text-6xl font-bold text-on-surface shrink-0">
                  {todaysKanji.character}
                </div>

                <div className="space-y-1.5 min-w-0">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-on-surface truncate">
                    {todaysKanji.meanings.join(' / ')}
                  </h2>
                  <p className="text-base text-on-surface">
                    On: {todaysKanji.onyomi.join('、') || '—'}
                  </p>
                  <p className="text-base text-on-surface-subtle">
                    Kun: {todaysKanji.kunyomi.join('、') || '—'}
                  </p>
                </div>
              </div>

              <KanjiLink
                character={todaysKanji.character}
                className={cn(
                  buttonVariants({ size: 'lg' }),
                  'w-full min-h-[48px] bg-[#23406B] hover:bg-[#1B3356] text-white font-semibold'
                )}
              >
                <span>Study</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </KanjiLink>
            </>
          ) : (
            <p className="text-base text-on-surface-subtle">
              No kanji available in your dataset yet.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 5. Study List */}
      <Card
        aria-label="Study List"
        className="flex flex-col justify-between gap-5 py-6"
      >
        <CardContent className="flex-1 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <span className="text-sm font-medium text-on-surface-subtle">
                Study List
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-4xl font-bold tabular-nums text-on-surface">
                  {summary.studyListCount}
                </span>
                <span className="text-base text-on-surface-subtle">
                  kanji saved
                </span>
              </div>
            </div>

            <Bookmark
              className="w-5 h-5 text-info shrink-0"
              aria-hidden="true"
            />
          </div>

          <p className="text-sm text-on-surface-subtle leading-relaxed">
            {summary.studyListCount === 0
              ? 'Your Study List is empty. Save kanji from Kanji Detail or Text Scanner to focus on them here.'
              : 'Focus on your bookmarked kanji in the Library or run a quick practice quiz.'}
          </p>

          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                to="/library?filter=study-list"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'lg' }),
                  'min-h-[48px] font-semibold'
                )}
              >
                <span>Open list</span>
              </Link>

              <Link
                to="/quiz"
                className={cn(
                  buttonVariants({ variant: 'default', size: 'lg' }),
                  'min-h-[48px] font-semibold'
                )}
              >
                <ListChecks className="w-4 h-4" aria-hidden="true" />
                <span>Practice quiz</span>
              </Link>
            </div>

            <p className="text-sm text-on-surface-subtle">
              Quizzes don&apos;t affect your progress.
            </p>
          </div>
        </CardContent>
      </Card>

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
