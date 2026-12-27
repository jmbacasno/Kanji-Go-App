import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  ListChecks,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type {
  QuizHistoryRecord,
  QuizMode,
  QuizPoolFilter,
  QuizSource,
} from '@/domain/entities/quiz';
import { QuizHistorySection } from '@/presentation/features/quiz/components/QuizHistorySection';
import { KanjiLink } from '@/presentation/components/KanjiLink';
import { QuizQuestionCard } from '@/presentation/components/QuizQuestionCard';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardContent,
  Progress,
  buttonVariants,
} from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';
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
import { QUIZ_TYPE_LABELS } from '@/presentation/utils/quizUi';

const MODE_OPTIONS: {
  mode: QuizMode;
  title: string;
  description: string;
}[] = [
  {
    mode: 'mixed',
    title: 'Mixed Daily Quiz',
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
    title: 'Draw Kanji (Stroke Recall)',
    description:
      'Draw each stroke from memory — snaps on match & hints after 3 misses.',
  },
  {
    mode: 'missing-component',
    title: 'Draw Missing Part',
    description:
      'Complete a kanji by drawing its missing component inside the dashed guide.',
  },
];

const QUESTION_COUNTS = [5, 10, 20] as const;

type QuizPhase = 'setup' | 'active' | 'summary';

export function QuizPage() {
  const { quizService } = useAppServices();
  const { kanjiList } = useKanjiListQuery();
  const { getProgressRecord } = useProgressMapQuery();
  const { user } = useUserQuery();
  const { mutateAsync: updateUser } = useUpdateUser();
  const { mutateAsync: recordQuizCompletion } = useRecordQuizCompletion();
  const { mutateAsync: addManyToStudyList } = useAddManyToStudyList();
  const soundEnabled = user.soundEnabled ?? true;

  const [searchParams] = useSearchParams();
  const initialPool =
    searchParams.get('pool') === 'study-list' ? 'study-list' : 'all';

  const [mode, setMode] = useState<QuizMode>('mixed');
  const [poolFilter, setPoolFilter] = useState<QuizPoolFilter>(initialPool);
  const [questionCount, setQuestionCount] = useState<number>(10);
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
      const historyEntries: Omit<QuizHistoryRecord, 'id'>[] = answers.map(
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

  const poolCounts = useMemo(() => {
    let needsStudy = 0;
    let studyList = 0;
    for (const k of kanjiList) {
      const rec = getProgressRecord(k.character);
      if (rec.status !== 'mastered') needsStudy += 1;
      if (rec.inStudyList) studyList += 1;
    }
    return {
      all: kanjiList.length,
      needsStudy,
      studyList,
    };
  }, [kanjiList, getProgressRecord]);

  const activePoolCount =
    poolFilter === 'needs-study'
      ? poolCounts.needsStudy
      : poolFilter === 'study-list'
        ? poolCounts.studyList
        : poolCounts.all;

  const { startRound } = session;

  const startQuiz = useCallback(async () => {
    const started = await startRound(() =>
      quizService.generateDeckQuiz({ poolFilter, mode, questionCount })
    );
    if (!started) return;

    setQuizSource('deck');
    setQueuedNotice(null);
    setNewlyLearnedCharacters([]);
    setEncounteredCharacters([]);
    setPhase('active');
  }, [quizService, mode, poolFilter, questionCount, startRound]);

  const missedEntries = useMemo(() => {
    const map = new Map<string, KanjiEntry>(kanjiList.map((k) => [k.character, k]));
    return session.missedCharacters
      .map((ch) => map.get(ch))
      .filter((entry): entry is KanjiEntry => Boolean(entry));
  }, [kanjiList, session.missedCharacters]);

  const newlyLearnedEntries = useMemo(() => {
    const map = new Map<string, KanjiEntry>(kanjiList.map((k) => [k.character, k]));
    return newlyLearnedCharacters
      .map((ch) => map.get(ch))
      .filter((entry): entry is KanjiEntry => Boolean(entry));
  }, [kanjiList, newlyLearnedCharacters]);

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
        .filter((k) => !getProgressRecord(k.character).inStudyList)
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
        <header className="border-b border-border pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Kanji Quiz
            </h1>
            <p className="text-xs text-muted-foreground">
              Recognition, context word &amp; stroke recall drills — marks newly encountered kanji as Learning without altering SRS review schedules.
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
              className="h-9 text-xs"
            >
              {soundEnabled ? (
                <Volume2
                  className="w-3.5 h-3.5 text-[#2E7D5B] dark:text-[#57B389]"
                  aria-hidden="true"
                />
              ) : (
                <VolumeX
                  className="w-3.5 h-3.5 text-muted-foreground"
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
                className="h-9 text-xs"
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
          <Card className="py-5 sm:py-6">
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-[#C83E3B]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-card-foreground">
                  1. Choose Quiz Format
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {MODE_OPTIONS.map((item) => {
                  const selected = mode === item.mode;
                  return (
                    <Button
                      key={item.mode}
                      variant="outline"
                      onPress={() => setMode(item.mode)}
                      aria-pressed={selected}
                      className={`h-auto w-full p-4 rounded-xl flex-col items-start text-left whitespace-normal ${
                        selected
                          ? 'border-[#C83E3B] bg-[#C83E3B]/5 dark:bg-[#C83E3B]/15 hover:bg-[#C83E3B]/10'
                          : 'bg-muted/40 hover:border-[#2B4C7E]'
                      }`}
                    >
                      <div className="text-sm font-semibold text-card-foreground">
                        {item.title}
                      </div>
                      <p className="mt-1 text-xs font-normal text-muted-foreground">
                        {item.description}
                      </p>
                    </Button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="py-5 sm:py-6">
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-card-foreground">
                  2. Kanji Pool
                </h2>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { value: 'all', label: `All (${poolCounts.all})` },
                      {
                        value: 'needs-study',
                        label: `Needs Study (${poolCounts.needsStudy})`,
                      },
                      {
                        value: 'study-list',
                        label: `Study List (${poolCounts.studyList})`,
                      },
                    ] as const
                  ).map((item) => (
                    <Button
                      key={item.value}
                      variant={poolFilter === item.value ? 'default' : 'outline'}
                      size="sm"
                      onPress={() => setPoolFilter(item.value)}
                      aria-pressed={poolFilter === item.value}
                      className={`h-9 text-xs whitespace-nowrap shrink-0 ${
                        poolFilter === item.value
                          ? 'border-[#2B4C7E] bg-[#2B4C7E] text-white hover:bg-[#223E68]'
                          : ''
                      }`}
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>
                {activePoolCount === 0 && (
                  <p className="text-xs text-[#C83E3B] dark:text-[#F06B68]">
                    No kanji in this pool yet — switch to All or queue kanji first.
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-card-foreground">
                  3. Questions
                </h2>
                <div className="flex flex-wrap gap-2">
                  {QUESTION_COUNTS.map((count) => (
                    <Button
                      key={count}
                      variant={questionCount === count ? 'default' : 'outline'}
                      size="sm"
                      onPress={() => setQuestionCount(count)}
                      aria-pressed={questionCount === count}
                      className={`h-9 px-4 font-mono text-xs tabular-nums ${
                        questionCount === count
                          ? 'border-[#C83E3B] bg-[#C83E3B] text-white hover:bg-[#AE322F]'
                          : ''
                      }`}
                    >
                      {count}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button
              size="lg"
              isDisabled={activePoolCount === 0 || session.isStarting}
              onPress={() => {
                void startQuiz();
              }}
              className="h-11 px-7 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-sm font-medium whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Start Quiz</span>
            </Button>
          </div>

          <QuizHistorySection />
        </div>
      )}

      {phase === 'active' && session.currentQuestion && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <AlertDialog isOpen={exitDialogOpen} onOpenChange={setExitDialogOpen}>
              <Button
                variant="outline"
                className="min-h-[44px] px-3 text-sm font-medium"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Exit</span>
              </Button>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Exit quiz?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Your progress in this quiz session will be lost.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep Going</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onPress={() => {
                      setExitDialogOpen(false);
                      setPhase('setup');
                    }}
                  >
                    Exit Quiz
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {quizSource === 'retry' && (
                <>
                  <span className="font-medium text-[#A92F25] dark:text-[#F06B68]">
                    Retry
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="hidden sm:inline font-medium text-muted-foreground">
                {QUIZ_TYPE_LABELS[session.currentQuestion.type]}
              </span>
              <span className="hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums">
                Score {session.correctCount}/{session.answeredSoFar}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-medium tabular-nums text-foreground">
                {Math.min(session.cursor + 1, session.questions.length)} /{' '}
                {session.questions.length}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onPress={() => {
                  void updateUser({ soundEnabled: !soundEnabled });
                }}
                aria-pressed={soundEnabled}
                aria-label={
                  soundEnabled
                    ? 'Mute quiz sound effects'
                    : 'Unmute quiz sound effects'
                }
                className="ml-1 size-9 text-muted-foreground hover:text-foreground"
              >
                {soundEnabled ? (
                  <Volume2
                    className="w-4 h-4 text-[#2E7D5B] dark:text-[#57B389]"
                    aria-hidden="true"
                  />
                ) : (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>

          <Progress
            aria-label="Quiz progress"
            value={Math.min(session.cursor + 1, session.questions.length)}
            maxValue={Math.max(1, session.questions.length)}
            className="h-1.5 bg-muted"
            indicatorClassName="bg-[#A92F25]"
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={`${session.roundKey}-${session.currentQuestion.id}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              <Card className="py-0 gap-0 rounded-2xl shadow-xs">
                <CardContent className="p-6 sm:p-10 min-h-[380px] flex flex-col justify-between gap-6">
                  <QuizQuestionCard
                    question={session.currentQuestion}
                    questionKey={`${session.roundKey}-${session.currentQuestion.id}`}
                    selectedOptionId={session.selectedOptionId}
                    strokeOutcome={session.strokeOutcome}
                    isLastQuestion={session.isLastQuestion}
                    finishLabel="View Results"
                    animateTransition={false}
                    onSelectOption={session.handleSelectOption}
                    onStrokeComplete={session.handleStrokeComplete}
                    onNext={() => {
                      void session.handleNext();
                    }}
                  />
                </CardContent>
              </Card>
            </motion.div>
          </AnimatePresence>
        </section>
      )}

      {phase === 'summary' && (
        <div className="space-y-6">
          <Card className="py-8">
            <CardContent className="text-center space-y-5">
              <Award
                className="w-10 h-10 text-[#2E7D5B] dark:text-[#57B389] mx-auto"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-card-foreground">
                  Quiz Complete
                </h2>
                <div className="font-mono text-4xl font-semibold tabular-nums text-card-foreground">
                  {session.scorePercentage}%
                </div>
                <p className="text-sm text-muted-foreground">
                  You answered{' '}
                  <span className="font-mono font-semibold tabular-nums text-card-foreground">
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
                  className="h-11 px-5 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-sm font-medium whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Retake Quiz</span>
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onPress={() => setPhase('setup')}
                  className="h-11 px-5 text-sm font-medium whitespace-nowrap shrink-0"
                >
                  Change Mode
                </Button>
                <Link
                  to="/"
                  className={cn(
                    buttonVariants({ variant: 'link', size: 'lg' }),
                    'h-11 px-5 text-sm font-medium text-[#2B4C7E] dark:text-[#6D94CE]'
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
                  <h3 className="font-display text-xl font-bold text-card-foreground">
                    Your Progress
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {newlyLearnedEntries.length > 0
                      ? `${newlyLearnedEntries.length} new kanji encountered in this quiz ${
                          newlyLearnedEntries.length === 1 ? 'is' : 'are'
                        } now marked Learning.`
                      : `All ${encounteredCharacters.length} kanji in this quiz were already tracked.`}
                  </p>
                </div>
                <BookOpen
                  className="w-5 h-5 text-[#23406B] dark:text-[#6D94CE] shrink-0"
                  aria-hidden="true"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-border text-center">
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#23406B] dark:text-[#6D94CE]">
                    {newlyLearnedEntries.length}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Marked Learning
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl font-bold tabular-nums text-card-foreground">
                    {Math.max(0, encounteredCharacters.length - newlyLearnedEntries.length)}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Already tracked
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl font-bold tabular-nums text-card-foreground">
                    {session.questions.length}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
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
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-border bg-muted/40 hover:border-[#2B4C7E] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-display text-2xl font-bold shrink-0">
                            {kanji.character}
                          </span>
                          <span className="text-sm font-medium truncate">
                            {kanji.meanings.join(' / ')}
                          </span>
                        </div>
                        <StatusIndicator status={rec.status} />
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
                    <h3 className="font-display text-xl font-bold text-card-foreground">
                      Missed Kanji ({missedEntries.length})
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Inspect stroke order, save them to your Study List, or retry them now.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                      isDisabled={missedNotInStudyListCharacters.length === 0}
                      onPress={() => {
                        void handleQueueMissed();
                      }}
                      className="h-10 px-4 bg-[#2B4C7E] hover:bg-[#223E68] text-white text-xs font-medium whitespace-nowrap shrink-0"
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
                      className="h-10 px-4 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Retry {missedEntries.length} Missed Kanji</span>
                    </Button>
                  </div>
                </div>

                {queuedNotice !== null && (
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-[#2E7D5B] dark:text-[#57B389]">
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
                        className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-muted/40 hover:border-[#2B4C7E] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-display text-3xl font-bold shrink-0">
                            {kanji.character}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">
                              {kanji.meanings.join(' / ')}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">
                              {[kanji.kunyomi[0], kanji.onyomi[0]]
                                .filter(Boolean)
                                .join(' · ') || '—'}
                            </div>
                          </div>
                        </div>
                        <StatusIndicator status={rec.status} />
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
