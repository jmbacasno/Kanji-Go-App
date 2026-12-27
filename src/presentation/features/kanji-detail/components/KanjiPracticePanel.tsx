import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Compass,
  RotateCcw,
} from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';
import { GuidedStrokeDragPad } from '@/presentation/features/kanji-detail/components/GuidedStrokeDragPad';
import { QuizQuestionCard } from '@/presentation/components/QuizQuestionCard';
import {
  QuizSessionFooter,
  QuizSessionShell,
  getQuizFooterTone,
} from '@/presentation/components/QuizSessionShell';
import {
  Button,
  Card,
  CardContent,
} from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useUserQuery } from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useQuizSession } from '@/presentation/hooks/useQuizSession';
import { useStrokes } from '@/presentation/hooks/useStrokes';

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
    stage === 'guided' ? 1 : 2 + session.cursor;
  const progressValue =
    stage === 'guided'
      ? guidedDone
        ? 1
        : 0
      : 1 + session.cursor + (session.isAnswered ? 1 : 0);

  const stageKey =
    stage === 'guided'
      ? `guided-${guidedRoundKey}`
      : stage === 'quiz' && session.currentQuestion
        ? `${session.roundKey}-${session.currentQuestion.id}`
        : 'summary';

  if (stage === 'summary') {
    return (
      <Card className="py-6 sm:py-8 rounded-2xl shadow-xs">
        <CardContent className="text-center space-y-6 py-2">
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
        </CardContent>
      </Card>
    );
  }

  return (
    <QuizSessionShell
      progressValue={progressValue}
      progressMax={Math.max(1, totalSteps)}
      progressLabel={`${currentStepNumber} / ${totalSteps}`}
      progressAriaLabel="Practice quiz progress"
      exitDialogOpen={exitDialogOpen}
      onExitDialogOpenChange={setExitDialogOpen}
      exitTitle="Exit practice?"
      exitDescription="Your progress in this practice session will be lost."
      exitCancelLabel="Keep Practicing"
      exitConfirmLabel="Exit Practice"
      onConfirmExit={() => {
        setExitDialogOpen(false);
        onExit();
      }}
      footerTone={
        stage === 'guided'
          ? guidedDone
            ? 'correct'
            : 'neutral'
          : getQuizFooterTone(session)
      }
      footer={
        stage === 'guided' ? (
          <div className="flex items-center justify-between gap-4">
            <Button
              type="button"
              variant="outline"
              size="lg"
              isDisabled={session.isStarting}
              onPress={() => {
                void startQuizRound();
              }}
              className="min-h-[48px] px-6 text-sm font-semibold"
            >
              Skip
            </Button>

            <Button
              type="button"
              size="lg"
              isDisabled={!guidedDone || session.isStarting}
              onPress={() => {
                void startQuizRound();
              }}
              className="min-h-[48px] px-7 text-sm font-semibold bg-[#2E7D5B] hover:bg-[#256649] text-white disabled:bg-muted disabled:text-muted-foreground data-disabled:bg-muted data-disabled:text-muted-foreground data-disabled:opacity-100"
            >
              Continue
            </Button>
          </div>
        ) : session.currentQuestion ? (
          <QuizSessionFooter
            key={stageKey}
            question={session.currentQuestion}
            questionKey={stageKey}
            isAnswered={session.isAnswered}
            isCorrect={session.isCorrect}
            wasSkipped={session.wasSkipped}
            canCheck={session.canCheck}
            strokeOutcome={session.strokeOutcome}
            isLastQuestion={session.isLastQuestion}
            finishLabel="Finish Practice"
            onSkip={session.handleSkip}
            onCheck={session.handleCheck}
            onContinue={() => {
              void session.handleNext();
            }}
          />
        ) : null
      }
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={stageKey}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {stage === 'guided' && (
            <div className="flex flex-col items-center gap-6">
              <div className="flex flex-col items-center text-center gap-2">
                <span className="text-sm font-semibold text-muted-foreground">
                  Guided Stroke Drag · {kanji.level ?? `Grade ${kanji.grade}`}
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Trace{' '}
                  <span className="font-kanji">{kanji.character}</span> (
                  {kanji.strokes} strokes)
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-md">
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
            </div>
          )}

          {stage === 'quiz' && session.currentQuestion && (
            <QuizQuestionCard
              question={session.currentQuestion}
              questionKey={stageKey}
              draftOptionId={session.draftOptionId}
              selectedOptionId={session.selectedOptionId}
              wasSkipped={session.wasSkipped}
              animateTransition={false}
              onSelectOption={session.handleSelectOption}
              onStrokeComplete={session.handleStrokeComplete}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </QuizSessionShell>
  );
}
