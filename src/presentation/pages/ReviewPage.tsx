import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  ListChecks,
  Undo2,
  X,
} from 'lucide-react';
import type { ReviewAnswerSnapshot } from '@/application/services/ReviewService';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { ReviewRating } from '@/domain/entities/progress';
import type { ReviewQueueItem } from '@/domain/services/reviewScheduler';
import { ExtraReviewLimitPicker } from '@/presentation/components/ExtraReviewLimitPicker';
import {
  ReviewForecastCard,
  ReviewQueuePreviewCard,
  StudyListBreakdownCard,
} from '@/presentation/features/review/components/ReviewOverviewPanels';
import {
  Button,
  Card,
  CardContent,
  buttonVariants,
} from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import {
  useKanjiListQuery,
  useProgressMapQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useFocusNow } from '@/presentation/hooks/useFocusNow';
import {
  useIncreaseTodayReviewLimit,
  useRestoreReviewAnswer,
  useSubmitReviewOutcome,
  useToggleStudyList,
} from '@/presentation/hooks/useStudyMutations';
import {
  estimateReviewMinutesLabel,
  formatIntervalDays,
  formatReviewDateLabel,
} from '@/presentation/utils/studyFormatters';

type ReviewScreen = 'overview' | 'question' | 'answer';

interface SessionRecap {
  rememberedCount: number;
  forgottenCharacters: string[];
}

interface SessionUndoEntry {
  storeSnapshot: ReviewAnswerSnapshot;
  previousQueue: ReviewQueueItem[];
  previousCursor: number;
  previousRememberedCharacters: string[];
  previousForgottenCharacters: string[];
}

function formatGradeLabel(grade: number): string | null {
  if (grade >= 1 && grade <= 6) return `Grade ${grade}`;
  if (grade === 8) return 'Secondary';
  if (grade === 9) return 'Jinmeiyō';
  return null;
}

export function ReviewPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { now, todayKey } = useFocusNow();

  const { reviewService } = useAppServices();
  const { kanjiList } = useKanjiListQuery();
  const { getProgressRecord, isFetched: progressFetched } =
    useProgressMapQuery();
  const { mutateAsync: submitReviewOutcome } = useSubmitReviewOutcome();
  const { mutateAsync: restoreReviewAnswer } = useRestoreReviewAnswer();
  const { mutateAsync: increaseTodayReviewLimit } =
    useIncreaseTodayReviewLimit();
  const { mutateAsync: toggleStudyList } = useToggleStudyList();

  const reviewQuery = useQuery({
    queryKey: [...queryKeys.reviewDayState, todayKey],
    queryFn: () => reviewService.getReviewDayState(now),
    enabled: progressFetched,
    placeholderData: keepPreviousData,
  });

  const reviewState = reviewQuery.data ?? null;

  const kanjiByCharacter = useMemo(() => {
    const map = new Map<string, KanjiEntry>();
    for (const entry of kanjiList) {
      map.set(entry.character, entry);
    }
    return map;
  }, [kanjiList]);

  const [screen, setScreen] = useState<ReviewScreen>('overview');
  const [queue, setQueue] = useState<ReviewQueueItem[]>([]);
  const [cursor, setCursor] = useState<number>(0);
  const [rememberedCharacters, setRememberedCharacters] = useState<string[]>([]);
  const [forgottenCharacters, setForgottenCharacters] = useState<string[]>([]);
  const [lastSessionRecap, setLastSessionRecap] = useState<SessionRecap | null>(
    null
  );
  const [undoStack, setUndoStack] = useState<SessionUndoEntry[]>([]);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const actionLockRef = useRef<boolean>(false);

  const isAutoMorePending =
    searchParams.get('mode') === 'more' &&
    screen === 'overview' &&
    !lastSessionRecap &&
    queue.length === 0 &&
    Boolean(reviewState && reviewState.dueWithinLimitEntries.length > 0);

  const effectiveScreen: ReviewScreen = isAutoMorePending ? 'question' : screen;
  const effectiveQueue = useMemo<ReviewQueueItem[]>(
    () =>
      isAutoMorePending && reviewState
        ? reviewState.dueWithinLimitEntries.map((k) => ({
            character: k.character,
            isRetry: false,
          }))
        : queue,
    [isAutoMorePending, reviewState, queue]
  );

  const startBatch = useCallback((entries: KanjiEntry[]) => {
    if (entries.length === 0) return;
    setQueue(entries.map((k) => ({ character: k.character, isRetry: false })));
    setCursor(0);
    setRememberedCharacters([]);
    setForgottenCharacters([]);
    setLastSessionRecap(null);
    setUndoStack([]);
    setScreen('question');
  }, []);

  const currentItem = effectiveQueue[cursor] ?? null;
  const currentKanji = useMemo(
    () => (currentItem ? kanjiByCharacter.get(currentItem.character) ?? null : null),
    [currentItem, kanjiByCharacter]
  );
  const currentRecord = currentKanji
    ? getProgressRecord(currentKanji.character)
    : null;

  const handleStartReview = useCallback(() => {
    if (!reviewState) return;
    startBatch(reviewState.dueWithinLimitEntries);
  }, [startBatch, reviewState]);

  const handleIncreaseLimitAndStart = useCallback(
    async (amount: number) => {
      if (!reviewState || actionLockRef.current) return;
      actionLockRef.current = true;
      setIsBusy(true);
      try {
        await increaseTodayReviewLimit(amount);
        const nextEntries = reviewState.allDueEntries.slice(0, amount);
        startBatch(nextEntries);
      } finally {
        actionLockRef.current = false;
        setIsBusy(false);
      }
    },
    [increaseTodayReviewLimit, reviewState, startBatch]
  );

  const handleExit = useCallback(() => {
    if (searchParams.has('mode')) {
      setSearchParams({}, { replace: true });
    }
    setScreen('overview');
    setQueue([]);
    setCursor(0);
    setUndoStack([]);
  }, [searchParams, setSearchParams]);

  const hasCurrentCard = currentKanji !== null;
  const handleShowAnswer = useCallback(() => {
    if (effectiveScreen !== 'question' || !hasCurrentCard) return;
    if (isAutoMorePending) {
      setQueue(effectiveQueue);
    }
    setScreen('answer');
  }, [effectiveScreen, hasCurrentCard, isAutoMorePending, effectiveQueue]);

  const handleAnswer = useCallback(
    async (rating: ReviewRating) => {
      if (screen !== 'answer' || !currentItem || actionLockRef.current) return;
      actionLockRef.current = true;
      setIsBusy(true);

      try {
        const snapshot = await submitReviewOutcome({
          character: currentItem.character,
          rating,
          isRetry: currentItem.isRetry,
        });

        const undoEntry: SessionUndoEntry = {
          storeSnapshot: snapshot,
          previousQueue: queue.map((item) => ({ ...item })),
          previousCursor: cursor,
          previousRememberedCharacters: [...rememberedCharacters],
          previousForgottenCharacters: [...forgottenCharacters],
        };

        const { nextQueue, nextCursor } = reviewService.advanceQueue(
          queue,
          cursor,
          rating
        );

        let nextRememberedCharacters = rememberedCharacters;
        let nextForgottenCharacters = forgottenCharacters;
        if (!currentItem.isRetry) {
          if (rating === 'again') {
            nextForgottenCharacters = forgottenCharacters.includes(currentItem.character)
              ? forgottenCharacters
              : [...forgottenCharacters, currentItem.character];
          } else {
            nextRememberedCharacters = [...rememberedCharacters, currentItem.character];
          }
        }

        if (nextCursor >= nextQueue.length) {
          if (searchParams.has('mode')) {
            setSearchParams({}, { replace: true });
          }
          setLastSessionRecap({
            rememberedCount: nextRememberedCharacters.length,
            forgottenCharacters: nextForgottenCharacters,
          });
          setQueue([]);
          setCursor(0);
          setRememberedCharacters([]);
          setForgottenCharacters([]);
          setUndoStack([]);
          setScreen('overview');
        } else {
          setRememberedCharacters(nextRememberedCharacters);
          setForgottenCharacters(nextForgottenCharacters);
          setUndoStack((prev) => [...prev, undoEntry]);
          setQueue(nextQueue);
          setCursor(nextCursor);
          setScreen('question');
        }
      } finally {
        actionLockRef.current = false;
        setIsBusy(false);
      }
    },
    [
      screen,
      currentItem,
      queue,
      cursor,
      rememberedCharacters,
      forgottenCharacters,
      searchParams,
      setSearchParams,
      reviewService,
      submitReviewOutcome,
    ]
  );

  const handleUndoLastAnswer = useCallback(async () => {
    if (undoStack.length === 0 || actionLockRef.current) return;
    actionLockRef.current = true;
    setIsBusy(true);

    try {
      const last = undoStack[undoStack.length - 1];
      await restoreReviewAnswer(last.storeSnapshot);

      setUndoStack((prev) => prev.slice(0, -1));
      setQueue(last.previousQueue);
      setCursor(last.previousCursor);
      setRememberedCharacters(last.previousRememberedCharacters);
      setForgottenCharacters(last.previousForgottenCharacters);
      setScreen('answer');
    } finally {
      actionLockRef.current = false;
      setIsBusy(false);
    }
  }, [undoStack, restoreReviewAnswer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (effectiveScreen === 'question' && e.code === 'Space') {
        e.preventDefault();
        handleShowAnswer();
      } else if (effectiveScreen === 'answer' && e.key === '1') {
        e.preventDefault();
        void handleAnswer('again');
      } else if (effectiveScreen === 'answer' && e.key === '2') {
        e.preventDefault();
        void handleAnswer('hard');
      } else if (effectiveScreen === 'answer' && e.key === '3') {
        e.preventDefault();
        void handleAnswer('good');
      } else if (effectiveScreen === 'answer' && e.key === '4') {
        e.preventDefault();
        void handleAnswer('easy');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [effectiveScreen, handleShowAnswer, handleAnswer]);

  const recapForgottenEntries = useMemo(
    () =>
      (lastSessionRecap?.forgottenCharacters ?? [])
        .map((ch) => kanjiByCharacter.get(ch))
        .filter((entry): entry is KanjiEntry => Boolean(entry)),
    [lastSessionRecap, kanjiByCharacter]
  );

  const ratingPreviews = useMemo(() => {
    if (!currentKanji) return null;
    const record = currentRecord ?? getProgressRecord(currentKanji.character);
    return reviewService.previewRatings(record, now);
  }, [currentKanji, currentRecord, getProgressRecord, reviewService, now]);

  const recapReviewedTotal = lastSessionRecap
    ? lastSessionRecap.rememberedCount + lastSessionRecap.forgottenCharacters.length
    : 0;
  const exampleWords = currentKanji ? currentKanji.words.slice(0, 3) : [];
  const gradeLabel = currentKanji ? formatGradeLabel(currentKanji.grade) : null;

  if (!reviewState) {
    return (
      <Card className="w-full">
        <CardContent className="p-10 text-center text-sm text-muted-foreground">
          Loading review queue...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="w-full space-y-6">
      {effectiveScreen === 'overview' && (
        <section className="space-y-6">
          <header className="border-b border-border pb-5 space-y-1.5">
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
              Flashcard Review
            </h1>
            <p className="text-sm text-muted-foreground">
              Spaced-repetition recall for kanji in your Study List.
            </p>
          </header>

          {lastSessionRecap && (
            <Card className="py-5 sm:py-6">
              <CardContent className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Award
                      className="w-6 h-6 text-[#4C6632] dark:text-[#57B389] shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <h2 className="font-display text-lg font-bold text-card-foreground">
                        Session complete
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        <span className="font-mono font-semibold tabular-nums text-card-foreground">
                          {lastSessionRecap.rememberedCount}
                        </span>{' '}
                        of{' '}
                        <span className="font-mono tabular-nums">
                          {recapReviewedTotal}
                        </span>{' '}
                        remembered
                      </p>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    onPress={() => setLastSessionRecap(null)}
                    aria-label="Dismiss session summary"
                    className="text-muted-foreground shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </div>

                {recapForgottenEntries.length > 0 ? (
                  <div className="space-y-2 pt-3 border-t border-border">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Forgotten kanji
                    </h3>
                    <ul className="divide-y divide-border border border-border rounded-xl overflow-hidden">
                      {recapForgottenEntries.map((entry) => {
                        const inList = getProgressRecord(entry.character).inStudyList;
                        return (
                          <li
                            key={entry.character}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 bg-muted/40"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="font-display text-2xl font-bold text-card-foreground shrink-0">
                                {entry.character}
                              </span>
                              <span className="text-sm text-muted-foreground truncate">
                                {entry.meanings.join(', ')}
                              </span>
                            </div>

                            <Button
                              variant="outline"
                              size="sm"
                              onPress={() => {
                                void toggleStudyList(entry.character);
                              }}
                              className={`min-h-[40px] px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                                inList
                                  ? 'border-[#4C6632]/40 bg-[#4C6632]/10 text-[#4C6632] dark:text-[#57B389] hover:bg-[#4C6632]/15'
                                  : 'border-[#23406B]/40 text-[#23406B] dark:text-[#6D94CE]'
                              }`}
                            >
                              {inList ? (
                                <>
                                  <BookmarkCheck
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>In Study List</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>+ Study List</span>
                                </>
                              )}
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground pt-3 border-t border-border">
                    None forgotten in this session.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 xl:col-span-8 space-y-6">
              {reviewState.status === 'no-started' && (
                <Card className="py-6 sm:py-10">
                  <CardContent className="text-center space-y-6">
                    <BookOpen
                      className="w-10 h-10 text-[#23406B] dark:text-[#6D94CE] mx-auto"
                      aria-hidden="true"
                    />
                    <div className="space-y-2">
                      <h2 className="font-display text-2xl font-bold text-card-foreground">
                        Nothing to review yet
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Add kanji to your Study List to mark them Learning and queue
                        them for review.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                      {reviewState.nextNewKanji && (
                        <Link
                          to={`/kanji/${encodeURIComponent(reviewState.nextNewKanji.character)}`}
                          className={cn(
                            buttonVariants({ size: 'lg' }),
                            'min-h-[48px] px-5 bg-[#A92F25] hover:bg-[#8E261E] text-white font-semibold'
                          )}
                        >
                          <span>Study a new kanji</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      )}
                      <Link
                        to="/quiz"
                        className={cn(
                          buttonVariants({ variant: 'outline', size: 'lg' }),
                          'min-h-[48px] px-5 font-medium'
                        )}
                      >
                        <ListChecks className="w-4 h-4" aria-hidden="true" />
                        <span>Practice quiz</span>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              )}

              {reviewState.status === 'reviews-available' && (
                <Card className="py-6 sm:py-8">
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-2 gap-4 pb-5 border-b border-border">
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-muted-foreground">
                          Due within today&apos;s limit
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-4xl font-bold tabular-nums text-card-foreground">
                            {reviewState.dueWithinLimitCount}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            kanji
                          </span>
                        </div>
                        {(reviewState.reviewedTodayCount > 0 ||
                          reviewState.extraLimit > 0 ||
                          reviewState.totalDueCount > reviewState.dueWithinLimitCount) && (
                          <p className="text-xs text-muted-foreground">
                            {reviewState.reviewedTodayCount}/
                            {reviewState.effectiveDailyLimit} reviewed today
                            {reviewState.extraLimit > 0
                              ? ` (+${reviewState.extraLimit} extra)`
                              : ''}
                            {reviewState.totalDueCount > reviewState.dueWithinLimitCount
                              ? ` · ${reviewState.totalDueCount} total due`
                              : ''}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Estimated time</span>
                        </div>
                        <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-card-foreground">
                          {estimateReviewMinutesLabel(reviewState.dueWithinLimitCount)}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <Button
                        size="lg"
                        onPress={handleStartReview}
                        className="w-full min-h-[48px] px-5 bg-[#A92F25] hover:bg-[#8E261E] text-white text-base font-semibold"
                      >
                        <span>Start review</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Button>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <Link
                          to="/quiz"
                          className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-[#23406B] dark:text-[#6D94CE] hover:underline"
                        >
                          <ListChecks className="w-4 h-4" aria-hidden="true" />
                          <span>Practice quiz</span>
                        </Link>
                        <span className="text-xs text-muted-foreground">
                          Quizzes don&apos;t change the schedule.
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {reviewState.status === 'all-caught-up' && (
                <Card className="py-6 sm:py-8">
                  <CardContent className="space-y-6">
                    <div className="text-center space-y-2">
                      <CheckCircle2
                        className="w-10 h-10 text-[#4C6632] dark:text-[#57B389] mx-auto"
                        aria-hidden="true"
                      />
                      <p className="font-display text-lg font-bold text-[#4C6632] dark:text-[#57B389]">
                        お疲れさま
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-card-foreground">
                        All caught up for today
                      </h2>
                    </div>

                    <div className="grid grid-cols-3 gap-3 py-4 border-y border-border text-center">
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">
                          Reviewed today
                        </div>
                        <div className="font-mono text-2xl font-bold tabular-nums text-card-foreground">
                          {reviewState.reviewedTodayCount}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground inline-flex items-center justify-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-[#A92F25]" aria-hidden="true" />
                          <span>Streak</span>
                        </div>
                        <div className="font-mono text-2xl font-bold tabular-nums text-card-foreground">
                          {reviewState.streakDays}{' '}
                          <span className="font-sans text-xs font-normal text-muted-foreground">
                            {reviewState.streakDays === 1 ? 'day' : 'days'}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">
                          Next review
                        </div>
                        <div className="font-mono text-sm font-semibold tabular-nums text-card-foreground">
                          {formatReviewDateLabel(reviewState.nextReviewDateKey, now) ??
                            'None scheduled'}
                        </div>
                        {reviewState.nextReviewCount > 0 && (
                          <div className="font-mono text-xs tabular-nums text-muted-foreground">
                            {reviewState.nextReviewCount} kanji
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                      {reviewState.nextNewKanji && (
                        <Link
                          to={`/kanji/${encodeURIComponent(reviewState.nextNewKanji.character)}`}
                          className={cn(
                            buttonVariants({ size: 'lg' }),
                            'min-h-[48px] px-5 bg-[#A92F25] hover:bg-[#8E261E] text-white font-semibold'
                          )}
                        >
                          <span>Study a new kanji</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      )}
                      <Link
                        to="/quiz"
                        className={cn(
                          buttonVariants({ size: 'lg' }),
                          'min-h-[48px] px-5 bg-[#23406B] hover:bg-[#1B3356] text-white font-semibold'
                        )}
                      >
                        <ListChecks className="w-4 h-4" aria-hidden="true" />
                        <span>Practice quiz</span>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              )}

              {reviewState.status === 'daily-goal-done' && (
                <Card className="py-6 sm:py-8">
                  <CardContent className="space-y-6">
                    <div className="text-center space-y-2">
                      <Award
                        className="w-10 h-10 text-[#4C6632] dark:text-[#57B389] mx-auto"
                        aria-hidden="true"
                      />
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-card-foreground">
                        Daily goal done
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        You reviewed{' '}
                        <span className="font-mono font-semibold tabular-nums text-card-foreground">
                          {reviewState.reviewedTodayCount}
                        </span>{' '}
                        unique kanji today
                        {reviewState.extraLimit > 0
                          ? ` (${reviewState.dailyLimit} goal + ${reviewState.extraLimit} extra)`
                          : ''}
                        .{' '}
                        <span className="font-mono font-semibold tabular-nums text-[#A92F25] dark:text-[#F06B68]">
                          {reviewState.waitingCount}
                        </span>{' '}
                        {reviewState.waitingCount === 1 ? 'kanji is' : 'kanji are'}{' '}
                        still waiting.
                      </p>
                    </div>

                    <ExtraReviewLimitPicker
                      key={`${reviewState.dailyLimit}-${reviewState.waitingCount}`}
                      dailyLimit={reviewState.dailyLimit}
                      waitingCount={reviewState.waitingCount}
                      isBusy={isBusy}
                      onConfirm={(amount) => {
                        void handleIncreaseLimitAndStart(amount);
                      }}
                    />

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <Link
                        to="/quiz"
                        className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-[#23406B] dark:text-[#6D94CE] hover:underline"
                      >
                        <ListChecks className="w-4 h-4" aria-hidden="true" />
                        <span>Practice quiz</span>
                      </Link>
                      <span className="text-xs text-muted-foreground">
                        Quizzes don&apos;t change the schedule.
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )}

              <ReviewQueuePreviewCard
                allDueEntries={reviewState.allDueEntries}
                dueWithinLimitCount={reviewState.dueWithinLimitCount}
                suggestedKanji={reviewState.suggestedKanji}
                todayKey={todayKey}
                getProgressRecord={getProgressRecord}
                onToggleStudyList={(character) => {
                  void toggleStudyList(character);
                }}
              />
            </div>

            <aside className="lg:col-span-5 xl:col-span-4 space-y-6">
              <ReviewForecastCard forecast={reviewState.forecast7Days} />
              <StudyListBreakdownCard
                breakdown={reviewState.studyListBreakdown}
              />
            </aside>
          </div>
        </section>
      )}

      {(effectiveScreen === 'question' || effectiveScreen === 'answer') &&
        currentKanji && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Button
                variant="outline"
                onPress={handleExit}
                className="min-h-[44px] px-3 text-sm font-medium"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Exit</span>
              </Button>

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {currentItem?.isRetry && (
                  <>
                    <span className="font-medium text-[#A92F25] dark:text-[#F06B68]">
                      Retry
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="font-mono font-medium tabular-nums text-foreground">
                  {Math.min(cursor + 1, effectiveQueue.length)} /{' '}
                  {effectiveQueue.length}
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-[#A92F25] transition-all duration-200"
                style={{
                  width: `${(Math.min(cursor + 1, effectiveQueue.length) / Math.max(1, effectiveQueue.length)) * 100}%`,
                }}
              />
            </div>

            <AnimatePresence mode="wait">
              {effectiveScreen === 'question' ? (
                <motion.div
                  key={`question-${cursor}-${currentKanji.character}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="bg-card text-card-foreground border border-border rounded-2xl p-6 sm:p-10 min-h-[380px] flex flex-col justify-between gap-6 shadow-xs"
                >
                  <div className="my-auto py-8 flex flex-col items-center justify-center text-center gap-3">
                    <span className="font-display text-8xl sm:text-9xl font-bold leading-none text-card-foreground select-none">
                      {currentKanji.character}
                    </span>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-border">
                    <Button
                      size="lg"
                      onPress={handleShowAnswer}
                      className="w-full min-h-[48px] px-6 text-base font-semibold"
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      <span>Show answer</span>
                    </Button>

                    <div className="flex items-center justify-between gap-3">
                      <span className="hidden sm:inline text-xs text-muted-foreground">
                        Press Space to reveal
                      </span>
                      {undoStack.length > 0 && (
                        <Button
                          variant="link"
                          size="sm"
                          isDisabled={isBusy}
                          onPress={() => {
                            void handleUndoLastAnswer();
                          }}
                          className="ml-auto min-h-[40px] px-3 text-xs font-medium text-[#23406B] dark:text-[#6D94CE]"
                        >
                          <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Undo last answer</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={`answer-${cursor}-${currentKanji.character}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="bg-card text-card-foreground border border-border rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-xs"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                    <div className="lg:col-span-6 space-y-5">
                      <div className="flex items-start gap-5">
                        <div className="w-24 h-24 rounded-xl border border-border bg-muted/60 flex items-center justify-center font-display text-6xl font-bold text-foreground shrink-0">
                          {currentKanji.character}
                        </div>

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <p className="text-xs text-muted-foreground">
                            {currentItem?.isRetry
                              ? 'End-of-session retry · Schedule unchanged'
                              : currentRecord && currentRecord.intervalDays > 0
                                ? `Streak ${currentRecord.correctCount} · Interval ${formatIntervalDays(currentRecord.intervalDays)}`
                                : 'First review · FSRS 90% recall'}
                          </p>
                          <h2 className="font-display text-2xl sm:text-3xl font-bold text-card-foreground text-balance">
                            {currentKanji.meanings.join(', ')}
                          </h2>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground pt-0.5">
                            {currentKanji.level && (
                              <span className="font-medium text-card-foreground">
                                JLPT {currentKanji.level}
                              </span>
                            )}
                            {currentKanji.level && gradeLabel && (
                              <span aria-hidden="true">·</span>
                            )}
                            {gradeLabel && <span>{gradeLabel}</span>}
                            {(currentKanji.level || gradeLabel) && (
                              <span aria-hidden="true">·</span>
                            )}
                            <span className="font-mono tabular-nums">
                              {currentKanji.strokes}{' '}
                              {currentKanji.strokes === 1 ? 'stroke' : 'strokes'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <Link
                              to={`/kanji/${encodeURIComponent(currentKanji.character)}`}
                              className="inline-flex items-center gap-0.5 font-medium text-[#23406B] dark:text-[#6D94CE] hover:underline whitespace-nowrap"
                            >
                              <span>Kanji details</span>
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 border-t border-border pt-4">
                        <div className="space-y-0.5">
                          <div className="text-xs text-muted-foreground">
                            On&apos;yomi
                          </div>
                          <div className="font-display text-base font-semibold text-card-foreground">
                            {currentKanji.onyomi.join('、') || '—'}
                          </div>
                        </div>
                        <div className="space-y-0.5">
                          <div className="text-xs text-muted-foreground">
                            Kun&apos;yomi
                          </div>
                          <div className="font-display text-base font-semibold text-card-foreground">
                            {currentKanji.kunyomi.join('、') || '—'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-6 lg:border-l lg:border-border lg:pl-8 border-t lg:border-t-0 border-border pt-4 lg:pt-0 space-y-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="text-xs font-medium text-muted-foreground">
                          Example words
                        </div>
                        {exampleWords.length > 0 && (
                          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                            {exampleWords.length} of {currentKanji.words.length}
                          </span>
                        )}
                      </div>

                      {exampleWords.length > 0 ? (
                        <ul className="divide-y divide-border">
                          {exampleWords.map((word) => (
                            <li
                              key={`${word.word}-${word.reading}`}
                              className="py-2.5 first:pt-1 last:pb-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5"
                            >
                              <span className="text-sm text-card-foreground">
                                <strong className="font-display text-base font-bold">
                                  {word.word}
                                </strong>{' '}
                                <span className="text-muted-foreground">
                                  ({word.reading})
                                </span>
                                {word.romaji && (
                                  <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                                    {word.romaji}
                                  </span>
                                )}
                              </span>
                              <span className="text-sm text-muted-foreground">
                                {word.meanings.join(', ')}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground">—</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <Button
                        variant="outline"
                        isDisabled={isBusy}
                        onPress={() => {
                          void handleAnswer('again');
                        }}
                        className="min-h-[56px] px-3 py-2 border-[#A92F25]/50 bg-[#A92F25]/10 text-[#A92F25] dark:text-[#F06B68] hover:bg-[#A92F25]/15 hover:text-[#A92F25] dark:hover:text-[#F06B68] flex-col gap-0.5"
                      >
                        <span className="text-sm font-semibold">Again</span>
                        <span className="font-mono text-[11px] opacity-80">
                          {currentItem?.isRetry
                            ? 'Retry'
                            : ratingPreviews
                              ? formatIntervalDays(ratingPreviews.again)
                              : '1d'}
                        </span>
                      </Button>

                      <Button
                        variant="outline"
                        isDisabled={isBusy}
                        onPress={() => {
                          void handleAnswer('hard');
                        }}
                        className="min-h-[56px] px-3 py-2 border-[#B45309]/40 bg-[#B45309]/10 text-[#92400E] dark:text-[#FBBF24] hover:bg-[#B45309]/15 hover:text-[#92400E] dark:hover:text-[#FBBF24] flex-col gap-0.5"
                      >
                        <span className="text-sm font-semibold">Hard</span>
                        <span className="font-mono text-[11px] opacity-80">
                          {currentItem?.isRetry
                            ? 'No change'
                            : ratingPreviews
                              ? formatIntervalDays(ratingPreviews.hard)
                              : '2d'}
                        </span>
                      </Button>

                      <Button
                        isDisabled={isBusy}
                        onPress={() => {
                          void handleAnswer('good');
                        }}
                        className="min-h-[56px] px-3 py-2 bg-[#4C6632] hover:bg-[#3E5328] text-white flex-col gap-0.5"
                      >
                        <span className="text-sm font-semibold">Good</span>
                        <span className="font-mono text-[11px] opacity-90">
                          {currentItem?.isRetry
                            ? 'No change'
                            : ratingPreviews
                              ? formatIntervalDays(ratingPreviews.good)
                              : '3d'}
                        </span>
                      </Button>

                      <Button
                        isDisabled={isBusy}
                        onPress={() => {
                          void handleAnswer('easy');
                        }}
                        className="min-h-[56px] px-3 py-2 bg-[#23406B] hover:bg-[#1B3356] text-white flex-col gap-0.5"
                      >
                        <span className="text-sm font-semibold">Easy</span>
                        <span className="font-mono text-[11px] opacity-90">
                          {currentItem?.isRetry
                            ? 'No change'
                            : ratingPreviews
                              ? formatIntervalDays(ratingPreviews.easy)
                              : '8d'}
                        </span>
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="hidden sm:inline text-xs text-muted-foreground">
                        1 = Again · 2 = Hard · 3 = Good · 4 = Easy
                      </span>

                      <Button
                        variant="outline"
                        size="sm"
                        isDisabled={undoStack.length === 0 || isBusy}
                        onPress={() => {
                          void handleUndoLastAnswer();
                        }}
                        className="ml-auto min-h-[44px] px-3 text-xs font-medium text-[#23406B] dark:text-[#6D94CE]"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Undo last answer</span>
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        )}

      {effectiveScreen === 'overview' && lastSessionRecap && (
        <div className="pt-1 text-center">
          <Link
            to="/"
            className={cn(
              buttonVariants({ variant: 'link' }),
              'min-h-[44px] px-4 text-sm font-medium text-[#23406B] dark:text-[#6D94CE]'
            )}
          >
            Back to Home
          </Link>
        </div>
      )}
    </div>
  );
}
