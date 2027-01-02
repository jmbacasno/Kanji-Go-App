import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
  X,
} from 'lucide-react';
import {
  getCardStage,
  type ReviewAnswerSnapshot,
} from '@/application/services/ReviewService';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type {
  KanjiProgress,
  ReviewRating,
} from '@/domain/entities/progress';
import type { ReviewQueueItem } from '@/domain/services/reviewScheduler';
import { indexBy } from '@/shared/utils/collections';
import { parseTimestamp } from '@/shared/utils/date';
import { KanjiLink } from '@/presentation/components/KanjiLink';
import {
  ReviewForecastCard,
  ReviewQueuePreviewCard,
  StudyListBreakdownCard,
} from '@/presentation/features/review/components/ReviewOverviewPanels';
import {
  ReviewSessionShell,
  type ReviewCounterBucket,
  type ReviewSessionCounts,
} from '@/presentation/features/review/components/ReviewSessionShell';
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
  useRestoreReviewAnswer,
  useSubmitReviewOutcome,
  useToggleStudyList,
} from '@/presentation/hooks/useStudyMutations';
import {
  estimateReviewMinutesLabel,
  formatDurationMinutes,
  formatDurationMs,
  formatIntervalDays,
  formatReviewDateLabel,
} from '@/presentation/utils/studyFormatters';

type ReviewScreen = 'overview' | 'question' | 'answer';

interface SessionRecap {
  rememberedCount: number;
  forgottenCharacters: string[];
  reviewedCount: number;
  totalDurationMs: number;
  avgDurationMs: number | null;
}

interface SessionUndoEntry {
  storeSnapshot: ReviewAnswerSnapshot;
  previousQueue: ReviewQueueItem[];
  previousCursor: number;
  previousRememberedCharacters: string[];
  previousForgottenCharacters: string[];
  previousSessionReviewCount: number;
  previousSessionTotalDurationMs: number;
  previousSessionTimedCount: number;
}

function TodayReviewMetrics({
  totalReviews,
  totalDurationMs,
  avgDurationMs,
}: {
  totalReviews: number;
  totalDurationMs: number;
  avgDurationMs: number | null;
}) {
  if (totalReviews <= 0) return null;

  return (
    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-outline-subtle text-center">
      <div className="space-y-0.5">
        <div className="text-xs text-on-surface-subtle">Reviews today</div>
        <div className="font-mono text-base font-semibold tabular-nums text-on-surface">
          {totalReviews}
        </div>
      </div>
      <div className="space-y-0.5">
        <div className="text-xs text-on-surface-subtle">Duration</div>
        <div className="font-mono text-base font-semibold tabular-nums text-on-surface">
          {formatDurationMs(totalDurationMs)}
        </div>
      </div>
      <div className="space-y-0.5">
        <div className="text-xs text-on-surface-subtle">Avg / card</div>
        <div className="font-mono text-base font-semibold tabular-nums text-on-surface">
          {avgDurationMs !== null ? formatDurationMs(avgDurationMs) : '—'}
        </div>
      </div>
    </div>
  );
}

function formatGradeLabel(grade: number): string | null {
  if (grade >= 1 && grade <= 6) return `Grade ${grade}`;
  if (grade === 8) return 'Secondary';
  if (grade === 9) return 'Jinmeiyō';
  return null;
}

export function ReviewPage() {
  const { now, todayKey } = useFocusNow();

  const { reviewService } = useAppServices();
  const { kanjiList } = useKanjiListQuery();
  const { getProgressRecord, isFetched: progressFetched } =
    useProgressMapQuery();
  const { mutateAsync: submitReviewOutcome } = useSubmitReviewOutcome();
  const { mutateAsync: restoreReviewAnswer } = useRestoreReviewAnswer();
  const { mutateAsync: toggleStudyList } = useToggleStudyList();

  const reviewQuery = useQuery({
    queryKey: [...queryKeys.reviewDayState, todayKey],
    queryFn: () => reviewService.getReviewDayState(now),
    enabled: progressFetched,
    placeholderData: keepPreviousData,
  });

  const reviewState = reviewQuery.data ?? null;

  const kanjiByCharacter = useMemo(
    () => indexBy(kanjiList, (entry) => entry.character),
    [kanjiList]
  );

  const [screen, setScreen] = useState<ReviewScreen>('overview');
  const [queue, setQueue] = useState<ReviewQueueItem[]>([]);
  const [cursor, setCursor] = useState<number>(0);
  const [rememberedCharacters, setRememberedCharacters] = useState<string[]>([]);
  const [forgottenCharacters, setForgottenCharacters] = useState<string[]>([]);
  const [sessionReviewCount, setSessionReviewCount] = useState<number>(0);
  const [sessionTotalDurationMs, setSessionTotalDurationMs] = useState<number>(0);
  const [sessionTimedCount, setSessionTimedCount] = useState<number>(0);
  const [sessionProgressOverrides, setSessionProgressOverrides] = useState<
    Record<string, KanjiProgress>
  >({});
  const [lastSessionRecap, setLastSessionRecap] = useState<SessionRecap | null>(
    null
  );
  const [undoStack, setUndoStack] = useState<SessionUndoEntry[]>([]);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const actionLockRef = useRef<boolean>(false);
  const cardStartedAtRef = useRef<number | null>(null);

  const effectiveScreen: ReviewScreen = screen;
  const effectiveQueue = queue;

  const getSessionRecord = useCallback(
    (character: string): KanjiProgress =>
      sessionProgressOverrides[character] ?? getProgressRecord(character),
    [sessionProgressOverrides, getProgressRecord]
  );

  const startBatch = useCallback((entries: KanjiEntry[]) => {
    if (entries.length === 0) return;
    setQueue(entries.map((k) => ({ character: k.character, isRetry: false })));
    setCursor(0);
    setRememberedCharacters([]);
    setForgottenCharacters([]);
    setSessionReviewCount(0);
    setSessionTotalDurationMs(0);
    setSessionTimedCount(0);
    setSessionProgressOverrides({});
    setLastSessionRecap(null);
    setUndoStack([]);
    cardStartedAtRef.current = Date.now();
    setScreen('question');
  }, []);

  const currentItem = effectiveQueue[cursor] ?? null;
  const currentKanji = useMemo(
    () => (currentItem ? kanjiByCharacter.get(currentItem.character) ?? null : null),
    [currentItem, kanjiByCharacter]
  );
  const currentRecord = currentKanji
    ? getSessionRecord(currentKanji.character)
    : null;

  useEffect(() => {
    if (effectiveScreen === 'question' && currentKanji) {
      cardStartedAtRef.current = Date.now();
    }
  }, [effectiveScreen, cursor, currentKanji]);

  const handleStartReview = useCallback(() => {
    if (!reviewState) return;
    startBatch(reviewState.dueWithinLimitEntries);
  }, [startBatch, reviewState]);

  const handleExit = useCallback(() => {
    cardStartedAtRef.current = null;
    setScreen('overview');
    setQueue([]);
    setCursor(0);
    setSessionReviewCount(0);
    setSessionTotalDurationMs(0);
    setSessionTimedCount(0);
    setSessionProgressOverrides({});
    setUndoStack([]);
  }, []);

  const hasCurrentCard = currentKanji !== null;
  const handleShowAnswer = useCallback(() => {
    if (effectiveScreen !== 'question' || !hasCurrentCard) return;
    setScreen('answer');
  }, [effectiveScreen, hasCurrentCard]);

  const handleAnswer = useCallback(
    async (rating: ReviewRating) => {
      if (screen !== 'answer' || !currentItem || actionLockRef.current) return;
      actionLockRef.current = true;
      setIsBusy(true);

      try {
        const durationMs =
          cardStartedAtRef.current !== null
            ? Math.max(0, Date.now() - cardStartedAtRef.current)
            : undefined;
        const result = await submitReviewOutcome({
          character: currentItem.character,
          rating,
          isRetry: currentItem.isRetry,
          durationMs,
        });

        const undoEntry: SessionUndoEntry = {
          storeSnapshot: result.snapshot,
          previousQueue: queue.map((item) => ({ ...item })),
          previousCursor: cursor,
          previousRememberedCharacters: [...rememberedCharacters],
          previousForgottenCharacters: [...forgottenCharacters],
          previousSessionReviewCount: sessionReviewCount,
          previousSessionTotalDurationMs: sessionTotalDurationMs,
          previousSessionTimedCount: sessionTimedCount,
        };

        const { nextQueue, nextCursor } = reviewService.advanceQueue(
          queue,
          cursor,
          rating,
          {
            staysInSession: result.staysInSession,
            scheduledMinutes: result.scheduledMinutes,
          }
        );

        let nextRememberedCharacters = rememberedCharacters;
        let nextForgottenCharacters = forgottenCharacters;
        if (!currentItem.isRetry) {
          if (rating === 'again') {
            nextForgottenCharacters = forgottenCharacters.includes(currentItem.character)
              ? forgottenCharacters
              : [...forgottenCharacters, currentItem.character];
          } else {
            nextRememberedCharacters = rememberedCharacters.includes(currentItem.character)
              ? rememberedCharacters
              : [...rememberedCharacters, currentItem.character];
          }
        } else if (
          rating === 'again' &&
          !forgottenCharacters.includes(currentItem.character)
        ) {
          // If a card passed initially in-session (e.g. Good -> 10m) and then lapsed
          // on its learning step, reflect it as forgotten in the recap.
          nextRememberedCharacters = rememberedCharacters.filter(
            (ch) => ch !== currentItem.character
          );
          nextForgottenCharacters = [
            ...forgottenCharacters,
            currentItem.character,
          ];
        }

        const nextSessionReviewCount = sessionReviewCount + 1;
        const nextSessionTotalDurationMs =
          sessionTotalDurationMs + (result.recordedDurationMs ?? 0);
        const nextSessionTimedCount =
          sessionTimedCount + (result.recordedDurationMs !== undefined ? 1 : 0);

        if (nextCursor >= nextQueue.length) {
          cardStartedAtRef.current = null;
          setLastSessionRecap({
            rememberedCount: nextRememberedCharacters.length,
            forgottenCharacters: nextForgottenCharacters,
            reviewedCount: nextSessionReviewCount,
            totalDurationMs: nextSessionTotalDurationMs,
            avgDurationMs:
              nextSessionTimedCount > 0
                ? Math.round(nextSessionTotalDurationMs / nextSessionTimedCount)
                : null,
          });
          setQueue([]);
          setCursor(0);
          setRememberedCharacters([]);
          setForgottenCharacters([]);
          setSessionReviewCount(0);
          setSessionTotalDurationMs(0);
          setSessionTimedCount(0);
          setSessionProgressOverrides({});
          setUndoStack([]);
          setScreen('overview');
        } else {
          setSessionProgressOverrides((prev) => ({
            ...prev,
            [result.updatedProgress.character]: result.updatedProgress,
          }));
          setRememberedCharacters(nextRememberedCharacters);
          setForgottenCharacters(nextForgottenCharacters);
          setSessionReviewCount(nextSessionReviewCount);
          setSessionTotalDurationMs(nextSessionTotalDurationMs);
          setSessionTimedCount(nextSessionTimedCount);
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
      sessionReviewCount,
      sessionTotalDurationMs,
      sessionTimedCount,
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

      setSessionProgressOverrides((prev) => {
        const next = { ...prev };
        if (last.storeSnapshot.previousProgress) {
          next[last.storeSnapshot.character] =
            last.storeSnapshot.previousProgress;
        } else {
          delete next[last.storeSnapshot.character];
        }
        return next;
      });
      setUndoStack((prev) => prev.slice(0, -1));
      setQueue(last.previousQueue);
      setCursor(last.previousCursor);
      setRememberedCharacters(last.previousRememberedCharacters);
      setForgottenCharacters(last.previousForgottenCharacters);
      setSessionReviewCount(last.previousSessionReviewCount);
      setSessionTotalDurationMs(last.previousSessionTotalDurationMs);
      setSessionTimedCount(last.previousSessionTimedCount);
      cardStartedAtRef.current = Date.now();
      setScreen('answer');
    } finally {
      actionLockRef.current = false;
      setIsBusy(false);
    }
  }, [undoStack, restoreReviewAnswer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (effectiveScreen === 'question' && e.code === 'Space') {
        if (target?.closest('button, a')) return;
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
    const record = currentRecord ?? getSessionRecord(currentKanji.character);
    const lastReviewMs = parseTimestamp(record.fsrsCard?.lastReviewAt) ?? 0;
    const previewNow = lastReviewMs > now.getTime() ? new Date(lastReviewMs) : now;
    return reviewService.previewRatings(record, previewNow);
  }, [currentKanji, currentRecord, getSessionRecord, reviewService, now]);

  const currentStage = getCardStage(currentRecord?.fsrsCard);
  const activeCounterBucket: ReviewCounterBucket =
    currentStage === 'learning' || currentStage === 'relearning'
      ? 'learning'
      : currentStage === 'review'
        ? 'review'
        : 'new';

  const remainingStageCounts = useMemo<ReviewSessionCounts>(() => {
    const seen = new Set<string>();
    let newCount = 0;
    let learningCount = 0;
    let reviewCount = 0;

    for (let i = cursor; i < effectiveQueue.length; i += 1) {
      const ch = effectiveQueue[i]?.character;
      if (!ch || seen.has(ch)) continue;
      seen.add(ch);
      const stage = getCardStage(getSessionRecord(ch).fsrsCard);
      if (stage === 'learning' || stage === 'relearning') {
        learningCount += 1;
      } else if (stage === 'review') {
        reviewCount += 1;
      } else {
        newCount += 1;
      }
    }

    return { newCount, learningCount, reviewCount };
  }, [effectiveQueue, cursor, getSessionRecord]);

  const recapReviewedTotal = lastSessionRecap
    ? lastSessionRecap.rememberedCount + lastSessionRecap.forgottenCharacters.length
    : 0;
  const exampleWords = currentKanji ? currentKanji.words.slice(0, 3) : [];
  const gradeLabel = currentKanji ? formatGradeLabel(currentKanji.grade) : null;

  if (!reviewState) {
    return (
      <Card className="w-full">
        <CardContent className="p-10 text-center text-base text-on-surface-subtle">
          Loading review queue...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="w-full space-y-6">
      {effectiveScreen === 'overview' && (
        <section className="space-y-6">
          <header className="border-b border-outline-subtle pb-5 space-y-1.5">
            <h1 className="font-display text-3xl font-bold tracking-tight text-on-surface">
              Flashcard Review
            </h1>
            <p className="text-base text-on-surface-subtle">
              Spaced-repetition recall for kanji in your Study List.
            </p>
          </header>

          {lastSessionRecap && (
            <Card className="py-5 sm:py-6">
              <CardContent className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Award
                      className="w-6 h-6 text-success shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <h2 className="font-display text-lg font-bold text-on-surface">
                        Session complete
                      </h2>
                      <p className="text-base text-on-surface-subtle">
                        <span className="font-mono font-semibold tabular-nums text-on-surface">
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
                    className="text-on-surface-subtle shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </div>

                <dl className="grid grid-cols-3 gap-3 pt-3 border-t border-outline-subtle text-center">
                  <div className="space-y-0.5">
                    <dt className="text-sm text-on-surface-subtle">Reviews made</dt>
                    <dd className="font-mono text-lg font-bold tabular-nums text-on-surface">
                      {lastSessionRecap.reviewedCount}
                    </dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-sm text-on-surface-subtle">Duration</dt>
                    <dd className="font-mono text-lg font-bold tabular-nums text-on-surface">
                      {formatDurationMs(lastSessionRecap.totalDurationMs)}
                    </dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-sm text-on-surface-subtle">Avg / card</dt>
                    <dd className="font-mono text-lg font-bold tabular-nums text-on-surface">
                      {lastSessionRecap.avgDurationMs !== null
                        ? formatDurationMs(lastSessionRecap.avgDurationMs)
                        : '—'}
                    </dd>
                  </div>
                </dl>

                {recapForgottenEntries.length > 0 ? (
                  <div className="space-y-2 pt-3 border-t border-outline-subtle">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-on-surface-subtle">
                      Forgotten kanji
                    </h3>
                    <ul className="divide-y divide-outline-subtle border border-outline-subtle rounded-xl overflow-hidden">
                      {recapForgottenEntries.map((entry) => {
                        const inList = getProgressRecord(entry.character).isInStudyList;
                        return (
                          <li
                            key={entry.character}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 bg-surface-high/40"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="font-display text-2xl font-bold text-on-surface shrink-0">
                                {entry.character}
                              </span>
                              <span className="text-base text-on-surface-subtle truncate">
                                {entry.meanings.join(', ')}
                              </span>
                            </div>

                            <Button
                              variant="outline"
                              size="sm"
                              onPress={() => {
                                void toggleStudyList(entry.character);
                              }}
                              className={`min-h-[40px] px-3 text-sm font-semibold whitespace-nowrap shrink-0 ${
                                inList
                                  ? 'border-success/40 bg-success/10 text-success hover:bg-success/15'
                                  : 'border-info/40 text-info'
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
                  <p className="text-sm text-on-surface-subtle pt-3 border-t border-outline-subtle">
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
                      className="w-10 h-10 text-info mx-auto"
                      aria-hidden="true"
                    />
                    <div className="space-y-2">
                      <h2 className="font-display text-2xl font-bold text-on-surface">
                        Nothing to review yet
                      </h2>
                      <p className="text-base text-on-surface-subtle">
                        Add kanji to your Study List to mark them Learning and queue
                        them for review.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                      {reviewState.nextNewKanji && (
                        <KanjiLink
                          character={reviewState.nextNewKanji.character}
                          className={cn(
                            buttonVariants({ size: 'lg' }),
                            'min-h-[48px] px-5 bg-[#A92F25] hover:bg-[#8E261E] text-white font-semibold'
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
                    <div className="grid grid-cols-2 gap-4 pb-5 border-b border-outline-subtle">
                      <div className="space-y-1">
                        <div className="text-sm font-medium text-on-surface-subtle">
                          Due within today&apos;s limit
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-4xl font-bold tabular-nums text-on-surface">
                            {reviewState.dueWithinLimitCount}
                          </span>
                          <span className="text-base text-on-surface-subtle">
                            kanji
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm font-medium">
                          {reviewState.dueStageCounts.newCount > 0 && (
                            <span className="font-mono tabular-nums text-info">
                              {reviewState.dueStageCounts.newCount}{' '}
                              <span className="font-body">new</span>
                            </span>
                          )}
                          {reviewState.dueStageCounts.learningCount > 0 && (
                            <span className="font-mono tabular-nums text-danger">
                              {reviewState.dueStageCounts.learningCount}{' '}
                              <span className="font-body">learning</span>
                            </span>
                          )}
                          {reviewState.dueStageCounts.reviewCount > 0 && (
                            <span className="font-mono tabular-nums text-success">
                              {reviewState.dueStageCounts.reviewCount}{' '}
                              <span className="font-body">review</span>
                            </span>
                          )}
                        </div>
                        {(reviewState.reviewedTodayCount > 0 ||
                          reviewState.totalDueCount > reviewState.dueWithinLimitCount) && (
                          <p className="text-sm text-on-surface-subtle">
                            {reviewState.reviewedTodayCount}/
                            {reviewState.dailyLimit} reviewed today
                            {reviewState.totalDueCount > reviewState.dueWithinLimitCount
                              ? ` · ${reviewState.totalDueCount} total due`
                              : ''}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="text-sm font-medium text-on-surface-subtle flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Estimated time</span>
                        </div>
                        <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-on-surface">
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
                          className="inline-flex items-center gap-2 min-h-[44px] text-base font-medium text-info hover:underline"
                        >
                          <ListChecks className="w-4 h-4" aria-hidden="true" />
                          <span>Practice quiz</span>
                        </Link>
                        <span className="text-sm text-on-surface-subtle">
                          Quizzes don&apos;t change the schedule.
                        </span>
                      </div>
                    </div>

                    <TodayReviewMetrics
                      totalReviews={reviewState.reviewedTodayTotal}
                      totalDurationMs={reviewState.reviewedTodayDurationMs}
                      avgDurationMs={reviewState.reviewedTodayAvgDurationMs}
                    />
                  </CardContent>
                </Card>
              )}

              {reviewState.status === 'all-caught-up' && (
                <Card className="py-6 sm:py-8">
                  <CardContent className="space-y-6">
                    <div className="text-center space-y-2">
                      <CheckCircle2
                        className="w-10 h-10 text-success mx-auto"
                        aria-hidden="true"
                      />
                      <p className="font-display text-lg font-bold text-success">
                        お疲れさま
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-on-surface">
                        All caught up for today
                      </h2>
                    </div>

                    <div className="grid grid-cols-3 gap-3 py-4 border-y border-outline-subtle text-center">
                      <div className="space-y-1">
                        <div className="text-sm text-on-surface-subtle">
                          Reviewed today
                        </div>
                        <div className="font-mono text-2xl font-bold tabular-nums text-on-surface">
                          {reviewState.reviewedTodayCount}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-sm text-on-surface-subtle inline-flex items-center justify-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-[#A92F25]" aria-hidden="true" />
                          <span>Streak</span>
                        </div>
                        <div className="font-mono text-2xl font-bold tabular-nums text-on-surface">
                          {reviewState.streakDays}{' '}
                          <span className="font-body text-sm font-normal text-on-surface-subtle">
                            {reviewState.streakDays === 1 ? 'day' : 'days'}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-sm text-on-surface-subtle">
                          Next review
                        </div>
                        <div className="font-mono text-base font-semibold tabular-nums text-on-surface">
                          {formatReviewDateLabel(reviewState.nextReviewDateKey, now) ??
                            'None scheduled'}
                        </div>
                        {reviewState.nextReviewCount > 0 && (
                          <div className="font-mono text-sm tabular-nums text-on-surface-subtle">
                            {reviewState.nextReviewCount} kanji
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                      {reviewState.nextNewKanji && (
                        <KanjiLink
                          character={reviewState.nextNewKanji.character}
                          className={cn(
                            buttonVariants({ size: 'lg' }),
                            'min-h-[48px] px-5 bg-[#A92F25] hover:bg-[#8E261E] text-white font-semibold'
                          )}
                        >
                          <span>Study a new kanji</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </KanjiLink>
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
                    <TodayReviewMetrics
                      totalReviews={reviewState.reviewedTodayTotal}
                      totalDurationMs={reviewState.reviewedTodayDurationMs}
                      avgDurationMs={reviewState.reviewedTodayAvgDurationMs}
                    />
                  </CardContent>
                </Card>
              )}

              {reviewState.status === 'daily-goal-done' && (
                <Card className="py-6 sm:py-8">
                  <CardContent className="space-y-6">
                    <div className="text-center space-y-2">
                      <Award
                        className="w-10 h-10 text-success mx-auto"
                        aria-hidden="true"
                      />
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-on-surface">
                        Daily goal done
                      </h2>
                      <p className="text-base text-on-surface-subtle">
                        You reviewed{' '}
                        <span className="font-mono font-semibold tabular-nums text-on-surface">
                          {reviewState.reviewedTodayCount}
                        </span>{' '}
                        unique kanji today.{' '}
                        <span className="font-mono font-semibold tabular-nums text-danger">
                          {reviewState.waitingCount}
                        </span>{' '}
                        {reviewState.waitingCount === 1 ? 'kanji is' : 'kanji are'}{' '}
                        waiting for tomorrow.
                      </p>
                    </div>

                    <TodayReviewMetrics
                      totalReviews={reviewState.reviewedTodayTotal}
                      totalDurationMs={reviewState.reviewedTodayDurationMs}
                      avgDurationMs={reviewState.reviewedTodayAvgDurationMs}
                    />

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                      {reviewState.nextNewKanji && (
                        <KanjiLink
                          character={reviewState.nextNewKanji.character}
                          className={cn(
                            buttonVariants({ variant: 'outline', size: 'lg' }),
                            'min-h-[48px] px-5 font-semibold'
                          )}
                        >
                          <span>Study a new kanji</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </KanjiLink>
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
          <ReviewSessionShell
            counts={remainingStageCounts}
            activeBucket={activeCounterBucket}
            onExit={handleExit}
            canUndo={undoStack.length > 0}
            undoDisabled={isBusy}
            onUndo={() => {
              void handleUndoLastAnswer();
            }}
            bodyClassName={effectiveScreen === 'answer' ? 'max-w-3xl' : undefined}
            footer={
              effectiveScreen === 'question' ? (
                <div className="flex items-center justify-between gap-4">
                  <span className="hidden sm:inline text-sm text-on-surface-subtle">
                    Press Space to reveal
                  </span>

                  <Button
                    size="lg"
                    onPress={handleShowAnswer}
                    className="min-h-[48px] px-8 text-base font-semibold w-full sm:w-auto"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>Show answer</span>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <Button
                      variant="outline"
                      isDisabled={isBusy}
                      onPress={() => {
                        void handleAnswer('again');
                      }}
                      className="min-h-[56px] px-3 py-2 border-danger/50 bg-danger/10 text-danger hover:bg-danger/15 hover:text-danger flex-col gap-0.5"
                    >
                      <span className="text-base font-semibold">Again</span>
                      <span className="font-mono text-xs opacity-80">
                        {ratingPreviews
                          ? formatDurationMinutes(ratingPreviews.again.scheduledMinutes)
                          : '1m'}
                      </span>
                    </Button>

                    <Button
                      variant="outline"
                      isDisabled={isBusy}
                      onPress={() => {
                        void handleAnswer('hard');
                      }}
                      className="min-h-[56px] px-3 py-2 border-warning/40 bg-warning/10 text-warning hover:bg-warning/15 hover:text-warning flex-col gap-0.5"
                    >
                      <span className="text-base font-semibold">Hard</span>
                      <span className="font-mono text-xs opacity-80">
                        {ratingPreviews
                          ? formatDurationMinutes(ratingPreviews.hard.scheduledMinutes)
                          : '6m'}
                      </span>
                    </Button>

                    <Button
                      isDisabled={isBusy}
                      onPress={() => {
                        void handleAnswer('good');
                      }}
                      className="min-h-[56px] px-3 py-2 bg-[#4C6632] hover:bg-[#3E5328] text-white flex-col gap-0.5"
                    >
                      <span className="text-base font-semibold">Good</span>
                      <span className="font-mono text-xs opacity-90">
                        {ratingPreviews
                          ? formatDurationMinutes(ratingPreviews.good.scheduledMinutes)
                          : '10m'}
                      </span>
                    </Button>

                    <Button
                      isDisabled={isBusy}
                      onPress={() => {
                        void handleAnswer('easy');
                      }}
                      className="min-h-[56px] px-3 py-2 bg-[#23406B] hover:bg-[#1B3356] text-white flex-col gap-0.5"
                    >
                      <span className="text-base font-semibold">Easy</span>
                      <span className="font-mono text-xs opacity-90">
                        {ratingPreviews
                          ? formatDurationMinutes(ratingPreviews.easy.scheduledMinutes)
                          : '8d'}
                      </span>
                    </Button>
                  </div>

                  <p className="hidden sm:block text-sm text-on-surface-subtle">
                    1 = Again · 2 = Hard · 3 = Good · 4 = Easy
                  </p>
                </div>
              )
            }
          >
            <AnimatePresence mode="wait">
              {effectiveScreen === 'question' ? (
                <motion.div
                  key={`question-${cursor}-${currentKanji.character}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col items-center justify-center text-center gap-4 py-8"
                >
                  <p className="text-base font-semibold text-on-surface-subtle">
                    {currentStage === 'relearning' ? (
                      <span className="text-danger">
                        Relearning · Recall meaning and readings
                      </span>
                    ) : currentStage === 'learning' ? (
                      <span className="text-info">
                        Learning · Recall meaning and readings
                      </span>
                    ) : (
                      'Recall meaning and readings'
                    )}
                  </p>
                  <span className="font-kanji text-8xl sm:text-9xl font-bold leading-none text-on-surface select-none">
                    {currentKanji.character}
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key={`answer-${cursor}-${currentKanji.character}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
                >
                  <div className="lg:col-span-6 space-y-5">
                    <div className="flex items-start gap-5">
                      <div className="w-24 h-24 rounded-2xl border border-outline-subtle bg-surface-high/50 flex items-center justify-center font-kanji text-6xl font-bold text-on-surface shrink-0">
                        {currentKanji.character}
                      </div>

                      <div className="space-y-1.5 min-w-0 flex-1">
                        <p className="text-sm text-on-surface-subtle">
                          {currentStage === 'relearning'
                            ? 'Relearning step · Pass to return to review'
                            : currentStage === 'learning'
                              ? 'Learning step · Pass steps to graduate'
                              : currentRecord?.fsrsCard && currentRecord.fsrsCard.intervalDays > 0
                                ? `Reps ${currentRecord.fsrsCard.reps} · Interval ${formatIntervalDays(currentRecord.fsrsCard.intervalDays)}`
                                : 'New card · FSRS 90% recall'}
                        </p>
                        <h2 className="font-display text-2xl sm:text-3xl font-bold text-on-surface text-balance">
                          {currentKanji.meanings.join(', ')}
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-on-surface-subtle pt-0.5">
                          {currentKanji.jlptLevel && (
                            <span className="font-medium text-on-surface">
                              JLPT {currentKanji.jlptLevel}
                            </span>
                          )}
                          {currentKanji.jlptLevel && gradeLabel && (
                            <span aria-hidden="true">·</span>
                          )}
                          {gradeLabel && <span>{gradeLabel}</span>}
                          {(currentKanji.jlptLevel || gradeLabel) && (
                            <span aria-hidden="true">·</span>
                          )}
                          <span className="font-mono tabular-nums">
                            {currentKanji.strokeCount}{' '}
                            {currentKanji.strokeCount === 1 ? 'stroke' : 'strokes'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <KanjiLink
                            character={currentKanji.character}
                            className="inline-flex items-center gap-0.5 font-medium text-info hover:underline whitespace-nowrap"
                          >
                            <span>Kanji details</span>
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </KanjiLink>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 border-t border-outline-subtle pt-4">
                      <div className="space-y-0.5">
                        <div className="text-sm text-on-surface-subtle">
                          On&apos;yomi
                        </div>
                        <div className="font-kanji text-base font-semibold text-on-surface">
                          {currentKanji.onyomi.join('、') || '—'}
                        </div>
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-sm text-on-surface-subtle">
                          Kun&apos;yomi
                        </div>
                        <div className="font-kanji text-base font-semibold text-on-surface">
                          {currentKanji.kunyomi.join('、') || '—'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-6 lg:border-l lg:border-outline-subtle lg:pl-8 border-t lg:border-t-0 border-outline-subtle pt-4 lg:pt-0 space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="text-sm font-medium text-on-surface-subtle">
                        Example words
                      </div>
                      {exampleWords.length > 0 && (
                        <span className="font-mono text-xs tabular-nums text-on-surface-subtle">
                          {exampleWords.length} of {currentKanji.words.length}
                        </span>
                      )}
                    </div>

                    {exampleWords.length > 0 ? (
                      <ul className="divide-y divide-outline-subtle">
                        {exampleWords.map((word) => (
                          <li
                            key={`${word.word}-${word.reading}`}
                            className="py-2.5 first:pt-1 last:pb-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5"
                          >
                            <span className="text-base text-on-surface">
                              <strong className="font-kanji text-base font-bold">
                                {word.word}
                              </strong>{' '}
                              <span className="text-on-surface-subtle">
                                ({word.reading})
                              </span>
                              {word.romaji && (
                                <span className="ml-1.5 font-mono text-sm text-on-surface-subtle">
                                  {word.romaji}
                                </span>
                              )}
                            </span>
                            <span className="text-base text-on-surface-subtle">
                              {word.meanings.join(', ')}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-base text-on-surface-subtle">—</p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </ReviewSessionShell>
        )}

      {effectiveScreen === 'overview' && lastSessionRecap && (
        <div className="pt-1 text-center">
          <Link
            to="/"
            className={cn(
              buttonVariants({ variant: 'link' }),
              'min-h-[44px] px-4 text-base font-medium text-info'
            )}
          >
            Back to Home
          </Link>
        </div>
      )}
    </div>
  );
}
