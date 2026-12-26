import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Compass,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';
import { GuidedStrokeDragPad } from '@/presentation/features/kanji-detail/components/GuidedStrokeDragPad';
import { QuizQuestionCard } from '@/presentation/components/QuizQuestionCard';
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
} from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import {
  useUpdateUser,
  useUserQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useQuizSession } from '@/presentation/hooks/useQuizSession';
import { useStrokes } from '@/presentation/hooks/useStrokes';
import { QUIZ_TYPE_LABELS } from '@/presentation/utils/quizUi';

interface KanjiPracticePanelProps {
  kanji: KanjiEntry;
  currentStatus: MasteryStatus;
  onSetStatus: (status: MasteryStatus) => Promise<void>;
  onRecordPractice: () => Promise<void>;
  onExit: () => void;
  onNextKanji: () => void;
}

type PracticeStage = 'guided' | 'quiz' | 'summary';

const BASE_PRACTICE_QUIZ_COUNT = 4;

export function KanjiPracticePanel({
  kanji,
  currentStatus,
  onSetStatus,
  onRecordPractice,
  onExit,
  onNextKanji,
}: KanjiPracticePanelProps) {
  const { quizService } = useAppServices();
  const { user } = useUserQuery();
  const { mutateAsync: updateUser } = useUpdateUser();
  const soundEnabled = user.soundEnabled ?? true;

  const [guidedRoundKey, setGuidedRoundKey] = useState(0);
  const [stage, setStage] = useState<PracticeStage>('guided');
  const [guidedDone, setGuidedDone] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);

  const session = useQuizSession({
    soundEnabled,
    keyboardActive: stage === 'quiz' && !exitDialogOpen,
    onComplete: async () => {
      await onRecordPractice();
      setStage('summary');
    },
  });

  const { startRound, resetSession } = session;

  const startQuizRound = useCallback(async () => {
    const started = await startRound(() =>
      quizService.generateKanjiPracticeQuiz(kanji.character)
    );
    if (started) {
      setStage('quiz');
    }
  }, [quizService, kanji.character, startRound]);

  const handlePracticeAgain = () => {
    setGuidedRoundKey((k) => k + 1);
    setGuidedDone(false);
    resetSession();
    setStage('guided');
  };

  const { data: strokeData } = useStrokes(kanji.character);
  const componentCountQuery = useQuery({
    queryKey: [
      ...queryKeys.kanjiLibrary,
      'practice-component-count',
      kanji.character,
    ],
    queryFn: () => quizService.getPracticeComponentCount(kanji.character),
    enabled: Boolean(strokeData),
  });
  const componentCount = componentCountQuery.data ?? 0;
  const expectedQuizCount = BASE_PRACTICE_QUIZ_COUNT + componentCount;

  const missingOutcomes = session.drawingOutcomes.filter(
    (d) => d.type === 'missing-component'
  );
  const fullRecallOutcome = session.drawingOutcomes.find(
    (d) => d.type === 'stroke-recall'
  );
  const cleanMissingCount = missingOutcomes.filter(
    (d) => !d.result.usedHint
  ).length;

  const quizLength = session.questions.length || expectedQuizCount;
  const totalSteps = 1 + quizLength;
  const currentStepNumber =
    stage === 'guided' ? 1 : stage === 'quiz' ? 2 + session.cursor : totalSteps;
  const activeStepLabel =
    stage === 'guided'
      ? 'Guided Stroke Drag'
      : stage === 'quiz' && session.currentQuestion
        ? QUIZ_TYPE_LABELS[session.currentQuestion.type]
        : 'Summary';

  const stageKey =
    stage === 'guided'
      ? `guided-${guidedRoundKey}`
      : stage === 'quiz' && session.currentQuestion
        ? `${session.roundKey}-${session.currentQuestion.id}`
        : 'summary';

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        {stage === 'summary' ? (
          <Button
            variant="outline"
            onPress={onExit}
            className="min-h-[44px] px-3 text-sm font-medium"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Exit</span>
          </Button>
        ) : (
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
                <AlertDialogTitle>Exit practice?</AlertDialogTitle>
                <AlertDialogDescription>
                  Your progress in this practice session will be lost.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep Practicing</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onPress={() => {
                    setExitDialogOpen(false);
                    onExit();
                  }}
                >
                  Exit Practice
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="hidden sm:inline font-medium text-muted-foreground">
            {activeStepLabel}
          </span>
          <span className="hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums">
            Score {session.correctCount}/
            {stage === 'quiz' ? session.answeredSoFar : quizLength}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono font-medium tabular-nums text-foreground">
            {currentStepNumber} / {totalSteps}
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
        aria-label="Practice quiz progress"
        value={stage === 'summary' ? totalSteps : currentStepNumber}
        maxValue={Math.max(1, totalSteps)}
        className="h-1.5 bg-muted"
        indicatorClassName="bg-[#A92F25]"
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={stageKey}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          <Card className="py-0 gap-0 rounded-2xl shadow-xs">
            <CardContent className="p-6 sm:p-10 min-h-[380px] flex flex-col justify-between gap-6">
              {stage === 'guided' && (
                <div className="flex flex-col justify-between gap-6 flex-1">
                  <div className="flex flex-col items-center text-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Guided Stroke Drag · {kanji.level ?? `Grade ${kanji.grade}`}
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                      Trace {kanji.character} ({kanji.strokes} strokes)
                    </h2>
                    <p className="text-xs text-muted-foreground max-w-md">
                      {componentCount > 0
                        ? `Drag the arrow along each stroke in order, then complete ${expectedQuizCount} questions covering meaning, reading, words, ${componentCount} missing parts, and stroke recall.`
                        : `Drag the arrow along each stroke in order, then complete ${expectedQuizCount} questions covering meaning, reading, words, and stroke recall.`}
                    </p>
                  </div>

                  <GuidedStrokeDragPad
                    key={`${kanji.character}-guided-${guidedRoundKey}`}
                    character={kanji.character}
                    onComplete={() => setGuidedDone(true)}
                  />

                  <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
                    <Button
                      type="button"
                      size="lg"
                      variant={guidedDone ? 'default' : 'outline'}
                      isDisabled={session.isStarting}
                      onPress={() => {
                        void startQuizRound();
                      }}
                    >
                      <span>
                        {guidedDone
                          ? `Continue to Quiz (${expectedQuizCount} Questions)`
                          : 'Skip to Quiz'}
                      </span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}

              {stage === 'quiz' && session.currentQuestion && (
                <QuizQuestionCard
                  question={session.currentQuestion}
                  questionKey={`${session.roundKey}-${session.currentQuestion.id}`}
                  selectedOptionId={session.selectedOptionId}
                  strokeOutcome={session.strokeOutcome}
                  isLastQuestion={session.isLastQuestion}
                  finishLabel="Finish Practice"
                  animateTransition={false}
                  onSelectOption={session.handleSelectOption}
                  onStrokeComplete={session.handleStrokeComplete}
                  onNext={() => {
                    void session.handleNext();
                  }}
                />
              )}

              {stage === 'summary' && (
                <div className="text-center space-y-6 py-4">
                  <Award
                    className="w-10 h-10 text-[#2E7D5B] dark:text-[#57B389] mx-auto"
                    aria-hidden="true"
                  />
                  <div className="space-y-1.5">
                    <h2 className="font-display text-2xl font-bold">
                      {kanji.character} Practice Complete
                    </h2>
                    <div className="font-mono text-4xl font-semibold tabular-nums">
                      {session.scorePercentage}%
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Quiz:{' '}
                      <span className="font-mono font-semibold tabular-nums text-foreground">
                        {session.correctCount} / {session.questions.length}
                      </span>{' '}
                      · Guided Trace:{' '}
                      <span className="font-medium text-foreground">
                        {guidedDone ? 'Done' : 'Skipped'}
                      </span>
                      {missingOutcomes.length > 0 && (
                        <>
                          {' '}
                          · Parts:{' '}
                          <span className="font-medium text-foreground">
                            {cleanMissingCount}/{missingOutcomes.length} clean
                          </span>
                        </>
                      )}
                      {fullRecallOutcome && (
                        <>
                          {' '}
                          · Stroke Recall:{' '}
                          <span className="font-medium text-foreground">
                            {fullRecallOutcome.result.usedHint ? 'With hint' : 'Clean'}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="max-w-lg mx-auto rounded-xl border border-border bg-muted/40 p-4 text-left space-y-1">
                    <div className="text-xs font-medium text-muted-foreground">
                      {kanji.meanings.join(' / ')} · On:{' '}
                      {kanji.onyomi.join('、') || '—'} · Kun:{' '}
                      {kanji.kunyomi.join('、') || '—'}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Radical {kanji.radical} · {kanji.strokes} strokes
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant={currentStatus === 'learning' ? 'secondary' : 'outline'}
                      onPress={() => {
                        void onSetStatus('learning');
                      }}
                      className={
                        currentStatus === 'learning'
                          ? 'border border-[#2B4C7E]/40 text-[#2B4C7E] dark:text-[#6D94CE]'
                          : ''
                      }
                    >
                      Mark Learning
                    </Button>
                    <Button
                      type="button"
                      variant={currentStatus === 'mastered' ? 'secondary' : 'outline'}
                      onPress={() => {
                        void onSetStatus('mastered');
                      }}
                      className={
                        currentStatus === 'mastered'
                          ? 'border border-[#2E7D5B]/40 text-[#2E7D5B] dark:text-[#57B389]'
                          : ''
                      }
                    >
                      Mark Mastered
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      onPress={onExit}
                    >
                      Back to Details
                    </Button>

                    <Button
                      type="button"
                      size="lg"
                      variant="secondary"
                      isDisabled={session.isStarting}
                      onPress={handlePracticeAgain}
                    >
                      {guidedDone ? (
                        <Compass className="size-4" aria-hidden="true" />
                      ) : (
                        <RotateCcw className="size-4" aria-hidden="true" />
                      )}
                      <span>Practice Again</span>
                    </Button>

                    <Button type="button" size="lg" onPress={onNextKanji}>
                      <span>Next Kanji</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
