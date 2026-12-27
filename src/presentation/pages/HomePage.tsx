import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { ExtraReviewLimitPicker } from '@/presentation/components/ExtraReviewLimitPicker';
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
import {
  useIncreaseTodayReviewLimit,
  usePinDailyKanji,
} from '@/presentation/hooks/useStudyMutations';
import { GOAL_LABELS, getGoalScopeCaption } from '@/presentation/utils/goalUi';
import {
  formatReviewDateLabel,
  getTimeGreeting,
} from '@/presentation/utils/studyFormatters';

export function HomePage() {
  const navigate = useNavigate();
  const { now, todayKey } = useFocusNow();
  const { studyDashboardService, reviewService } = useAppServices();
  const { hydrated, user } = useUserQuery();
  const { mutateAsync: updateUser } = useUpdateUser();
  const { mutateAsync: pinDailyKanji } = usePinDailyKanji();
  const { mutateAsync: increaseTodayReviewLimit } =
    useIncreaseTodayReviewLimit();
  const [showMorePicker, setShowMorePicker] = useState(false);
  const [isIncreasingLimit, setIsIncreasingLimit] = useState(false);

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
  const todaysKanjiPinned = overviewQuery.data?.todaysKanjiPinned ?? false;

  useEffect(() => {
    if (todaysKanji && !todaysKanjiPinned) {
      void pinDailyKanji({ dateKey: todayKey, character: todaysKanji.character });
    }
  }, [todaysKanji, todaysKanjiPinned, todayKey, pinDailyKanji]);

  if (!overviewQuery.data || !reviewQuery.data) {
    return (
      <Card>
        <CardContent className="p-10 text-center text-sm text-muted-foreground">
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
      <header className="md:col-span-2 border-b border-border pb-5 space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            {GOAL_LABELS[user.goalType]} <span aria-hidden="true">·</span>{' '}
            {todayKey}
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground"
            style={{ textWrap: 'balance' }}
          >
            {displayName ? `${greeting}, ${displayName}` : greeting}
          </h1>
        </div>

        {showBackupReminder && (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[#A92F25]/30 bg-[#A92F25]/8 dark:bg-[#A92F25]/15 px-4 py-3 text-sm"
          >
            <div className="flex items-start sm:items-center gap-2.5 text-foreground">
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
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'min-h-[48px] px-4 border-[#A92F25]/40 text-xs font-semibold text-[#A92F25] dark:text-[#F06B68] hover:bg-muted whitespace-nowrap shrink-0'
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
                  <span className="text-xs font-medium text-muted-foreground">
                    Due for review
                  </span>
                  <h2 className="font-display text-2xl font-bold text-card-foreground">
                    Nothing to review yet
                  </h2>
                </div>
                <BookOpen
                  className="w-5 h-5 text-[#23406B] dark:text-[#6D94CE] shrink-0"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-3">
                <p className="text-xs text-muted-foreground leading-relaxed">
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
                  <span className="text-xs font-medium text-muted-foreground">
                    Due for review
                  </span>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-4xl font-bold tabular-nums text-card-foreground">
                      {reviewState.dueWithinLimitCount}
                    </span>
                    <span className="text-sm text-muted-foreground">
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
                <p className="text-xs text-muted-foreground">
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
                  <span className="text-xs font-medium text-muted-foreground">
                    Due for review
                  </span>
                  <h2 className="font-display text-2xl font-bold text-card-foreground">
                    Daily goal done
                  </h2>
                </div>
                <Award
                  className="w-5 h-5 text-[#4C6632] dark:text-[#57B389] shrink-0"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono font-semibold tabular-nums text-card-foreground">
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
                    <Button
                      size="lg"
                      onPress={() => setShowMorePicker(true)}
                      className="min-h-[48px] bg-[#A92F25] hover:bg-[#8E261E] text-white font-semibold"
                    >
                      <span>Review more</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Button>
                    <Link
                      to="/quiz"
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'lg' }),
                        'min-h-[48px] border-[#23406B]/40 text-[#23406B] dark:text-[#6D94CE] font-semibold'
                      )}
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
                  <h2 className="font-display text-2xl font-bold text-card-foreground">
                    All caught up for today
                  </h2>
                </div>
                <CheckCircle2
                  className="w-5 h-5 text-[#4C6632] dark:text-[#57B389] shrink-0"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-3">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Reviewed today:{' '}
                  <span className="font-mono font-semibold tabular-nums text-card-foreground">
                    {reviewState.reviewedTodayCount}
                  </span>{' '}
                  <span aria-hidden="true">·</span> Next review:{' '}
                  <span className="font-mono font-semibold tabular-nums text-card-foreground">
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
                      'flex-1 min-h-[48px] border-[#23406B]/40 text-[#23406B] dark:text-[#6D94CE] font-semibold'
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
            <div className="space-y-2 pr-2 border-r border-border">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Target
                  className="w-3.5 h-3.5 text-[#23406B] dark:text-[#6D94CE] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{GOAL_LABELS[user.goalType]}</span>
              </div>

              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-card-foreground">
                  {goalStats.mastered}/{goalStats.total}
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#4C6632] dark:text-[#57B389]">
                  {goalStats.percentage}%
                </span>
              </div>

              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#4C6632] dark:bg-[#57B389] transition-all duration-200"
                  style={{ width: `${goalStats.percentage}%` }}
                />
              </div>

              <p className="text-[11px] text-muted-foreground">
                {getGoalScopeCaption(user.goalType)}
              </p>
            </div>

            <div className="space-y-2 pl-1">
              <div className="flex items-center justify-between gap-1 text-xs font-medium text-muted-foreground">
                <span>Current streak</span>
                <Flame
                  className={`w-4 h-4 shrink-0 ${
                    streakStats.streakDays > 0
                      ? 'text-[#A92F25] dark:text-[#F06B68]'
                      : 'text-muted-foreground'
                  }`}
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-card-foreground">
                  {streakStats.streakDays}
                </span>
                <span className="text-xs text-muted-foreground">
                  {streakStats.streakDays === 1 ? 'day' : 'days'}
                </span>
              </div>

              <p className="text-[11px] text-muted-foreground leading-snug">
                {streakStats.studiedToday
                  ? 'Active today — streak counted.'
                  : 'Complete 1 review or study 1 new kanji today.'}
              </p>
            </div>
          </div>

          {goalStats.isComplete && (
            <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-card-foreground space-y-0.5">
                <div className="font-semibold text-[#4C6632] dark:text-[#57B389]">
                  Congratulations! You mastered all {goalStats.total} kanji in{' '}
                  {GOAL_LABELS[user.goalType]}.
                </div>
                {goalStats.nextGoalId ? (
                  <div className="text-muted-foreground">
                    Ready for the next step? Try {GOAL_LABELS[goalStats.nextGoalId]}.
                  </div>
                ) : (
                  <div className="text-muted-foreground">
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
                  className="min-h-[48px] bg-[#4C6632] hover:bg-[#3D5228] text-white text-xs font-semibold whitespace-nowrap shrink-0"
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
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Sparkles className="w-3.5 h-3.5 text-[#A92F25]" aria-hidden="true" />
              <span>Today&apos;s kanji</span>
            </div>
            {todaysKanjiStatus && <StatusIndicator status={todaysKanjiStatus} />}
          </div>

          {todaysKanji ? (
            <>
              <div className="flex items-center gap-5">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl border border-border bg-muted/60 flex items-center justify-center font-display text-5xl sm:text-6xl font-bold text-foreground shrink-0">
                  {todaysKanji.character}
                </div>

                <div className="space-y-1.5 min-w-0">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-card-foreground truncate">
                    {todaysKanji.meanings.join(' / ')}
                  </h2>
                  <p className="text-sm text-card-foreground">
                    On: {todaysKanji.onyomi.join('、') || '—'}
                  </p>
                  <p className="text-sm text-muted-foreground">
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
            <p className="text-sm text-muted-foreground">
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
              <span className="text-xs font-medium text-muted-foreground">
                Study List
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-4xl font-bold tabular-nums text-card-foreground">
                  {summary.studyListCount}
                </span>
                <span className="text-sm text-muted-foreground">
                  kanji saved
                </span>
              </div>
            </div>

            <Bookmark
              className="w-5 h-5 text-[#23406B] dark:text-[#6D94CE] shrink-0"
              aria-hidden="true"
            />
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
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
                to={summary.studyListCount > 0 ? '/quiz?pool=study-list' : '/quiz'}
                className={cn(
                  buttonVariants({ variant: 'default', size: 'lg' }),
                  'min-h-[48px] font-semibold'
                )}
              >
                <ListChecks className="w-4 h-4" aria-hidden="true" />
                <span>Practice quiz</span>
              </Link>
            </div>

            <p className="text-xs text-muted-foreground">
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
