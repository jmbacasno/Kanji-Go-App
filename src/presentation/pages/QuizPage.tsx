import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { JlptLevel, KanjiEntry } from '@/domain/entities/kanji';
import type {
  QuizLog,
  QuizMode,
  QuizPoolFilter,
  QuizSource,
} from '@/domain/entities/quiz';
import { QuizHistorySection } from '@/presentation/features/quiz/components/QuizHistorySection';
import { KanjiLink } from '@/presentation/components/KanjiLink';
import { QuizQuestionCard } from '@/presentation/components/QuizQuestionCard';
import {
  QuizSessionFooter,
  QuizSessionShell,
  getQuizFooterTone,
} from '@/presentation/components/QuizSessionShell';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import {
  Button,
  Card,
  CardContent,
  Input,
  buttonVariants,
} from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';
import { indexBy } from '@/shared/utils/collections';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import {
  useKanjiListQuery,
  useProgressMapQuery,
  useUpdateUser,
  useUserQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useQuizSession } from '@/presentation/hooks/useQuizSession';
import {
  useAddManyToStudyList,
  useRecordQuizCompletion,
} from '@/presentation/hooks/useStudyMutations';

const MODE_OPTIONS: {
  mode: QuizMode;
  title: string;
  description: string;
}[] = [
  {
    mode: 'mixed',
    title: 'Mixed',
    description:
      'Balances meaning, kanji, context word, stroke recall, and missing-part drawing.',
  },
  {
    mode: 'kanji-to-meaning',
    title: 'Kanji → Meaning',
    description: 'See a kanji and choose its English meaning.',
  },
  {
    mode: 'meaning-to-kanji',
    title: 'Meaning → Kanji',
    description: 'See an English meaning and pick the matching kanji.',
  },
  {
    mode: 'word-meaning',
    title: 'Word → Meaning',
    description: 'Read a compound Japanese word and choose what it means.',
  },
  {
    mode: 'meaning-to-word',
    title: 'Meaning → Word',
    description: 'See an English meaning and pick the matching compound word.',
  },
  {
    mode: 'word-reading',
    title: 'Word → Reading',
    description: 'Read a compound Japanese word and choose its kana reading.',
  },
  {
    mode: 'reading-to-word',
    title: 'Reading → Word',
    description: 'Read a kana reading and pick the matching compound word.',
  },
  {
    mode: 'stroke-recall',
    title: 'Draw Kanji',
    description:
      'Draw each stroke from memory — snaps on match & hints after 3 misses.',
  },
  {
    mode: 'missing-component',
    title: 'Missing Part',
    description:
      'Complete a kanji by drawing its missing component inside the dashed guide.',
  },
];

const QUESTION_COUNTS = [5, 10, 15, 20, 25] as const;

const POOL_OPTIONS: { value: QuizPoolFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'learning', label: 'Learning' },
  { value: 'mastered', label: 'Mastered' },
  { value: 'study-list', label: 'Study List' },
];

const LEVEL_OPTIONS: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

const getQuizChipClass = (selected: boolean) =>
  `h-9 w-auto px-3.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 ${
    selected
      ? 'border-danger bg-danger/10 text-danger hover:bg-danger/15 hover:text-danger'
      : 'bg-surface-high/40 text-on-surface hover:border-info'
  }`;

type QuizPhase = 'setup' | 'active' | 'summary';

export function QuizPage() {
  const { quizService } = useAppServices();
  const { kanjiList } = useKanjiListQuery();
  const { getProgressRecord } = useProgressMapQuery();
  const { user } = useUserQuery();
  const {
    data: missingComponentEligible,
    isLoading: isMissingComponentEligibleLoading,
  } = useQuery({
    queryKey: queryKeys.missingComponentEligible,
    queryFn: () => quizService.getMissingComponentEligibleCharacters(),
    staleTime: Infinity,
  });
  const { mutateAsync: updateUser } = useUpdateUser();
  const { mutateAsync: recordQuizCompletion } = useRecordQuizCompletion();
  const { mutateAsync: addManyToStudyList } = useAddManyToStudyList();
  const soundEnabled = user.soundEnabled ?? true;

  const [mode, setMode] = useState<QuizMode>('mixed');
  const [poolFilter, setPoolFilter] = useState<QuizPoolFilter>('all');
  const [selectedLevels, setSelectedLevels] = useState<JlptLevel[]>([]);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [isCustomCount, setIsCustomCount] = useState(false);
  const [customCountInput, setCustomCountInput] = useState('12');
  const [quizSource, setQuizSource] = useState<QuizSource>('deck');
  const [phase, setPhase] = useState<QuizPhase>('setup');
  const [queuedNotice, setQueuedNotice] = useState<number | null>(null);
  const [newlyLearnedCharacters, setNewlyLearnedCharacters] = useState<string[]>([]);
  const [encounteredCharacters, setEncounteredCharacters] = useState<string[]>([]);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);

  const session = useQuizSession({
    soundEnabled,
    keyboardActive: phase === 'active' && !exitDialogOpen,
    onComplete: async ({
      sessionId,
      questionCount: completedCount,
      encounteredCharacters: sessionEncounteredCharacters,
      answers,
    }) => {
      const historyEntries: Omit<QuizLog, 'id'>[] = answers.map(
        (a) => ({
          sessionId,
          character: a.character,
          quizSource,
          quizType: a.quizType,
          isCorrect: a.isCorrect,
          answeredAt: a.answeredAt,
        })
      );
      const markedCharacters = await recordQuizCompletion({
        answeredCount: completedCount,
        encounteredCharacters: sessionEncounteredCharacters,
        historyEntries,
      });
      setEncounteredCharacters(sessionEncounteredCharacters);
      setNewlyLearnedCharacters(markedCharacters);
      setPhase('summary');
    },
  });

  const toggleLevel = useCallback((level: JlptLevel) => {
    setSelectedLevels((prev) =>
      prev.includes(level)
        ? prev.filter((item) => item !== level)
        : [...prev, level]
    );
  }, []);

  const poolCounts = useMemo<Record<QuizPoolFilter, number>>(() => {
    const counts: Record<QuizPoolFilter, number> = {
      all: 0,
      new: 0,
      learning: 0,
      mastered: 0,
      'study-list': 0,
    };
    for (const k of kanjiList) {
      if (
        selectedLevels.length > 0 &&
        (!k.jlptLevel || !selectedLevels.includes(k.jlptLevel))
      ) {
        continue;
      }
      counts.all += 1;
      const record = getProgressRecord(k.character);
      counts[record.masteryStatus] += 1;
      if (record.isInStudyList) counts['study-list'] += 1;
    }
    return counts;
  }, [kanjiList, selectedLevels, getProgressRecord]);

  const levelCounts = useMemo<Record<JlptLevel, number>>(() => {
    const counts: Record<JlptLevel, number> = {
      N5: 0,
      N4: 0,
      N3: 0,
      N2: 0,
      N1: 0,
    };
    for (const k of kanjiList) {
      if (!k.jlptLevel) continue;
      const record = getProgressRecord(k.character);
      const matchesPool =
        poolFilter === 'all' ||
        (poolFilter === 'study-list'
          ? record.isInStudyList
          : record.masteryStatus === poolFilter);
      if (matchesPool) {
        counts[k.jlptLevel] += 1;
      }
    }
    return counts;
  }, [kanjiList, poolFilter, getProgressRecord]);

  const activePoolCount = poolCounts[poolFilter];

  const eligiblePoolCount = useMemo(() => {
    let count = 0;
    for (const k of kanjiList) {
      if (
        selectedLevels.length > 0 &&
        (!k.jlptLevel || !selectedLevels.includes(k.jlptLevel))
      ) {
        continue;
      }
      const record = getProgressRecord(k.character);
      const matchesPool =
        poolFilter === 'all' ||
        (poolFilter === 'study-list'
          ? record.isInStudyList
          : record.masteryStatus === poolFilter);
      if (
        matchesPool &&
        quizService.isEligibleForMode(k, mode, missingComponentEligible)
      ) {
        count += 1;
      }
    }
    return count;
  }, [
    kanjiList,
    selectedLevels,
    poolFilter,
    mode,
    getProgressRecord,
    quizService,
    missingComponentEligible,
  ]);

  const isCheckingMissingEligibility =
    mode === 'missing-component' && isMissingComponentEligibleLoading;

  const excludedCount = Math.max(0, activePoolCount - eligiblePoolCount);
  const parsedCustomCount = Number.parseInt(customCountInput, 10);
  const effectiveQuestionCount = isCustomCount
    ? Number.isFinite(parsedCustomCount) && parsedCustomCount > 0
      ? parsedCustomCount
      : 0
    : questionCount;
  const displayQuestionCount = Math.min(
    effectiveQuestionCount,
    eligiblePoolCount
  );
  const isCappedToEligible =
    eligiblePoolCount > 0 && effectiveQuestionCount > eligiblePoolCount;

  const { startRound } = session;

  const startQuiz = useCallback(async () => {
    if (effectiveQuestionCount <= 0) return;
    const started = await startRound(() =>
      quizService.generateDeckQuiz({
        poolFilter,
        jlptLevels: selectedLevels,
        mode,
        questionCount: effectiveQuestionCount,
      })
    );
    if (!started) return;

    setQuizSource('deck');
    setQueuedNotice(null);
    setNewlyLearnedCharacters([]);
    setEncounteredCharacters([]);
    setPhase('active');
  }, [
    quizService,
    mode,
    poolFilter,
    selectedLevels,
    effectiveQuestionCount,
    startRound,
  ]);

  const kanjiByChar = useMemo(
    () => indexBy(kanjiList, (k) => k.character),
    [kanjiList]
  );

  const missedEntries = useMemo(
    () =>
      session.missedCharacters
        .map((ch) => kanjiByChar.get(ch))
        .filter((entry): entry is KanjiEntry => Boolean(entry)),
    [kanjiByChar, session.missedCharacters]
  );

  const newlyLearnedEntries = useMemo(
    () =>
      newlyLearnedCharacters
        .map((ch) => kanjiByChar.get(ch))
        .filter((entry): entry is KanjiEntry => Boolean(entry)),
    [kanjiByChar, newlyLearnedCharacters]
  );

  const startRetryQuiz = useCallback(async () => {
    const characters = missedEntries.map((k) => k.character);
    if (characters.length === 0) return;

    const started = await startRound(() =>
      quizService.generateRetryQuiz({ characters, mode })
    );
    if (!started) return;

    setQuizSource('retry');
    setQueuedNotice(null);
    setNewlyLearnedCharacters([]);
    setEncounteredCharacters([]);
    setPhase('active');
  }, [quizService, missedEntries, mode, startRound]);

  const missedNotInStudyListCharacters = useMemo(
    () =>
      missedEntries
        .filter((k) => !getProgressRecord(k.character).isInStudyList)
        .map((k) => k.character),
    [missedEntries, getProgressRecord]
  );

  const handleQueueMissed = async () => {
    if (missedNotInStudyListCharacters.length === 0) return;
    const count = missedNotInStudyListCharacters.length;
    await addManyToStudyList(missedNotInStudyListCharacters);
    setQueuedNotice(count);
  };

  return (
    <div className="w-full space-y-6">
      {phase !== 'active' && (
        <header className="border-b border-outline-subtle pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Kanji Quiz
            </h1>
            <p className="text-sm text-on-surface-subtle">
              Recognition, context word, and stroke recall drills.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start">
            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                void updateUser({ soundEnabled: !soundEnabled });
              }}
              aria-pressed={soundEnabled}
              aria-label={
                soundEnabled
                  ? 'Mute quiz sound effects'
                  : 'Unmute quiz sound effects'
              }
              className="h-9 text-sm"
            >
              {soundEnabled ? (
                <Volume2
                  className="w-3.5 h-3.5 text-success"
                  aria-hidden="true"
                />
              ) : (
                <VolumeX
                  className="w-3.5 h-3.5 text-on-surface-subtle"
                  aria-hidden="true"
                />
              )}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </Button>

            {phase !== 'setup' && (
              <Button
                variant="outline"
                size="sm"
                onPress={() => setPhase('setup')}
                className="h-9 text-sm"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Change Setup</span>
              </Button>
            )}
          </div>
        </header>
      )}

      {phase === 'setup' && (
        <div className="space-y-6">
          <Card className="py-5">
            <CardContent className="space-y-5">
              <div className="space-y-2.5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-on-surface-subtle">
                  Pool
                </h2>
                <div className="flex flex-wrap gap-2">
                  {POOL_OPTIONS.map((item) => (
                    <Button
                      key={item.value}
                      variant="outline"
                      size="sm"
                      onPress={() => setPoolFilter(item.value)}
                      aria-pressed={poolFilter === item.value}
                      className={getQuizChipClass(poolFilter === item.value)}
                    >
                      {item.label} ({poolCounts[item.value]})
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-outline-subtle">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-on-surface-subtle">
                    Level
                  </h2>
                  {selectedLevels.length > 0 ? (
                    <Button
                      variant="link"
                      size="sm"
                      onPress={() => setSelectedLevels([])}
                      className="h-auto p-0 text-xs font-medium text-on-surface-subtle hover:text-on-surface"
                    >
                      Clear
                    </Button>
                  ) : (
                    <span className="text-xs text-on-surface-subtle">
                      All levels
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {LEVEL_OPTIONS.map((level) => {
                    const selected = selectedLevels.includes(level);
                    return (
                      <Button
                        key={level}
                        variant="outline"
                        size="sm"
                        onPress={() => toggleLevel(level)}
                        aria-pressed={selected}
                        className={getQuizChipClass(selected)}
                      >
                        {level} ({levelCounts[level]})
                      </Button>
                    );
                  })}
                </div>
                {activePoolCount === 0 && (
                  <p className="text-sm text-danger">
                    No kanji match the selected pool and level — adjust your
                    filters first.
                  </p>
                )}
              </div>

              <div className="space-y-2.5 pt-4 border-t border-outline-subtle">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-on-surface-subtle">
                  Questions
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {QUESTION_COUNTS.map((count) => {
                    const selected = !isCustomCount && questionCount === count;
                    return (
                      <Button
                        key={count}
                        variant="outline"
                        size="sm"
                        onPress={() => {
                          setIsCustomCount(false);
                          setQuestionCount(count);
                        }}
                        aria-pressed={selected}
                        className={cn(
                          getQuizChipClass(selected),
                          'font-mono tabular-nums'
                        )}
                      >
                        {count}
                      </Button>
                    );
                  })}

                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => setIsCustomCount(true)}
                    aria-pressed={isCustomCount}
                    className={getQuizChipClass(isCustomCount)}
                  >
                    Custom
                  </Button>

                  {isCustomCount && (
                    <Input
                      type="number"
                      min={1}
                      max={Math.max(1, eligiblePoolCount)}
                      inputMode="numeric"
                      value={customCountInput}
                      onChange={(event) => setCustomCountInput(event.target.value)}
                      aria-label="Custom question count"
                      placeholder="1–100"
                      className="h-9 w-24 font-mono text-sm tabular-nums"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-outline-subtle">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-on-surface-subtle">
                  Format
                </h2>

                <div className="flex flex-wrap gap-2">
                  {MODE_OPTIONS.map((item) => {
                    const selected = mode === item.mode;
                    return (
                      <Button
                        key={item.mode}
                        variant="outline"
                        size="sm"
                        onPress={() => setMode(item.mode)}
                        aria-pressed={selected}
                        className={getQuizChipClass(selected)}
                      >
                        {item.title}
                      </Button>
                    );
                  })}
                </div>

                <p className="text-sm text-on-surface-subtle">
                  {MODE_OPTIONS.find((item) => item.mode === mode)?.description}
                </p>

                {isCheckingMissingEligibility ? (
                  <p className="text-sm text-on-surface-subtle">
                    Checking stroke groups…
                  </p>
                ) : eligiblePoolCount === 0 ? (
                  <p className="text-sm text-danger">
                    0 eligible kanji found for this format
                    {excludedCount > 0
                      ? ` (${excludedCount} skipped — ${
                          mode === 'missing-component'
                            ? 'requires 2+ stroke groups and 3+ strokes'
                            : 'requires at least 1 word'
                        })`
                      : ''}
                    .
                  </p>
                ) : (
                  <p className="text-sm text-on-surface-subtle">
                    <span className="font-mono font-medium tabular-nums text-on-surface">
                      {eligiblePoolCount}
                    </span>{' '}
                    eligible kanji found
                    {excludedCount > 0 && (
                      <>
                        {' '}
                        (
                        <span className="font-mono tabular-nums">
                          {excludedCount}
                        </span>{' '}
                        skipped —{' '}
                        {mode === 'missing-component'
                          ? 'requires 2+ stroke groups and 3+ strokes'
                          : 'requires at least 1 word'}
                        )
                      </>
                    )}
                    .
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-outline-subtle">
                <p className="text-sm text-on-surface-subtle">
                  {MODE_OPTIONS.find((item) => item.mode === mode)?.title} ·{' '}
                  <span className="font-mono tabular-nums">
                    {displayQuestionCount}
                  </span>{' '}
                  {displayQuestionCount === 1 ? 'question' : 'questions'}
                  {isCappedToEligible && (
                    <>
                      {' '}
                      (all{' '}
                      <span className="font-mono tabular-nums">
                        {eligiblePoolCount}
                      </span>{' '}
                      eligible)
                    </>
                  )}
                </p>

                <Button
                  size="lg"
                  isDisabled={
                    isCheckingMissingEligibility ||
                    eligiblePoolCount === 0 ||
                    effectiveQuestionCount <= 0 ||
                    session.isStarting
                  }
                  onPress={() => {
                    void startQuiz();
                  }}
                  className="w-full sm:w-auto h-11 px-7 bg-danger hover:bg-danger/90 text-on-danger text-base font-medium whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Start Quiz</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          <QuizHistorySection />
        </div>
      )}

      {phase === 'active' && session.currentQuestion && (
        <QuizSessionShell
          progressValue={session.cursor + (session.isAnswered ? 1 : 0)}
          progressMax={Math.max(1, session.questions.length)}
          progressLabel={`${Math.min(session.cursor + 1, session.questions.length)} / ${session.questions.length}`}
          progressAriaLabel="Quiz progress"
          exitDialogOpen={exitDialogOpen}
          onExitDialogOpenChange={setExitDialogOpen}
          exitTitle="Exit quiz?"
          exitDescription="Your progress in this quiz session will be lost."
          exitCancelLabel="Keep Going"
          exitConfirmLabel="Exit Quiz"
          onConfirmExit={() => {
            setExitDialogOpen(false);
            setPhase('setup');
          }}
          footerTone={getQuizFooterTone(session)}
          footer={
            <QuizSessionFooter
              key={`${session.roundKey}-${session.currentQuestion.id}`}
              question={session.currentQuestion}
              questionKey={`${session.roundKey}-${session.currentQuestion.id}`}
              isAnswered={session.isAnswered}
              isCorrect={session.isCorrect}
              wasSkipped={session.wasSkipped}
              canCheck={session.canCheck}
              strokeOutcome={session.strokeOutcome}
              isLastQuestion={session.isLastQuestion}
              finishLabel="View Results"
              onSkip={session.handleSkip}
              onCheck={session.handleCheck}
              onContinue={() => {
                void session.handleNext();
              }}
            />
          }
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`${session.roundKey}-${session.currentQuestion.id}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              <QuizQuestionCard
                question={session.currentQuestion}
                questionKey={`${session.roundKey}-${session.currentQuestion.id}`}
                draftOptionId={session.draftOptionId}
                selectedOptionId={session.selectedOptionId}
                wasSkipped={session.wasSkipped}
                animateTransition={false}
                onSelectOption={session.handleSelectOption}
                onStrokeComplete={session.handleStrokeComplete}
              />
            </motion.div>
          </AnimatePresence>
        </QuizSessionShell>
      )}

      {phase === 'summary' && (
        <div className="space-y-6">
          <Card className="py-8">
            <CardContent className="text-center space-y-5">
              <Award
                className="w-10 h-10 text-success mx-auto"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-on-surface">
                  Quiz Complete
                </h2>
                <div className="font-mono text-4xl font-semibold tabular-nums text-on-surface">
                  {session.scorePercentage}%
                </div>
                <p className="text-base text-on-surface-subtle">
                  You answered{' '}
                  <span className="font-mono font-semibold tabular-nums text-on-surface">
                    {session.correctCount} / {session.questions.length}
                  </span>{' '}
                  questions cleanly.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  size="lg"
                  isDisabled={session.isStarting}
                  onPress={() => {
                    void startQuiz();
                  }}
                  className="h-11 px-5 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-base font-medium whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Retake Quiz</span>
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onPress={() => setPhase('setup')}
                  className="h-11 px-5 text-base font-medium whitespace-nowrap shrink-0"
                >
                  Change Mode
                </Button>
                <Link
                  to="/"
                  className={cn(
                    buttonVariants({ variant: 'link', size: 'lg' }),
                    'h-11 px-5 text-base font-medium text-info'
                  )}
                >
                  Back to Home
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card aria-label="Your Progress" className="py-5 sm:py-6">
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-on-surface">
                    Your Progress
                  </h3>
                  <p className="text-sm text-on-surface-subtle">
                    {newlyLearnedEntries.length > 0
                      ? `${newlyLearnedEntries.length} new kanji encountered in this quiz ${
                          newlyLearnedEntries.length === 1 ? 'is' : 'are'
                        } now marked Learning.`
                      : `All ${encounteredCharacters.length} kanji in this quiz were already tracked.`}
                  </p>
                </div>
                <BookOpen
                  className="w-5 h-5 text-info shrink-0"
                  aria-hidden="true"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-outline-subtle text-center">
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl font-bold tabular-nums text-info">
                    {newlyLearnedEntries.length}
                  </div>
                  <div className="text-xs text-on-surface-subtle">
                    Marked Learning
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl font-bold tabular-nums text-on-surface">
                    {Math.max(0, encounteredCharacters.length - newlyLearnedEntries.length)}
                  </div>
                  <div className="text-xs text-on-surface-subtle">
                    Already tracked
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl font-bold tabular-nums text-on-surface">
                    {session.questions.length}
                  </div>
                  <div className="text-xs text-on-surface-subtle">
                    Practiced
                  </div>
                </div>
              </div>

              {newlyLearnedEntries.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {newlyLearnedEntries.map((kanji) => {
                    const rec = getProgressRecord(kanji.character);
                    return (
                      <KanjiLink
                        key={kanji.character}
                        character={kanji.character}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-outline-subtle bg-surface-high/40 hover:border-info transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-display text-2xl font-bold shrink-0">
                            {kanji.character}
                          </span>
                          <span className="text-base font-medium truncate">
                            {kanji.meanings.join(' / ')}
                          </span>
                        </div>
                        <StatusIndicator status={rec.masteryStatus} />
                      </KanjiLink>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {missedEntries.length > 0 && (
            <Card className="py-5 sm:py-6">
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div>
                    <h3 className="font-display text-xl font-bold text-on-surface">
                      Missed Kanji ({missedEntries.length})
                    </h3>
                    <p className="text-sm text-on-surface-subtle">
                      Inspect stroke order, save them to your Study List, or retry them now.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                      isDisabled={missedNotInStudyListCharacters.length === 0}
                      onPress={() => {
                        void handleQueueMissed();
                      }}
                      className="h-10 px-4 bg-[#2B4C7E] hover:bg-[#223E68] text-white text-sm font-medium whitespace-nowrap shrink-0"
                    >
                      <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {missedNotInStudyListCharacters.length > 0
                          ? `Add ${missedNotInStudyListCharacters.length} to Study List`
                          : 'All in Study List'}
                      </span>
                    </Button>

                    <Button
                      isDisabled={session.isStarting}
                      onPress={() => {
                        void startRetryQuiz();
                      }}
                      className="h-10 px-4 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-sm font-medium whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Retry {missedEntries.length} Missed Kanji</span>
                    </Button>
                  </div>
                </div>

                {queuedNotice !== null && (
                  <div className="inline-flex items-center gap-2 text-sm font-medium text-success">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Added {queuedNotice} kanji to your study list.</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {missedEntries.map((kanji) => {
                    const rec = getProgressRecord(kanji.character);
                    return (
                      <KanjiLink
                        key={kanji.character}
                        character={kanji.character}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-outline-subtle bg-surface-high/40 hover:border-info transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-display text-3xl font-bold shrink-0">
                            {kanji.character}
                          </span>
                          <div className="min-w-0">
                            <div className="text-base font-medium truncate">
                              {kanji.meanings.join(' / ')}
                            </div>
                            <div className="text-sm text-on-surface-subtle truncate">
                              {[kanji.kunyomi[0], kanji.onyomi[0]]
                                .filter(Boolean)
                                .join(' · ') || '—'}
                            </div>
                          </div>
                        </div>
                        <StatusIndicator status={rec.masteryStatus} />
                      </KanjiLink>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
