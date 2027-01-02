import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Award, RotateCcw } from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';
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
import { useUserQuery } from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useQuizSession } from '@/presentation/hooks/useQuizSession';

interface KanjiPracticePanelProps {
  kanji: KanjiEntry;
  currentStatus: MasteryStatus;
  onSetStatus: (status: MasteryStatus) => Promise<void>;
  onRecordPractice: () => Promise<void>;
  onExit: () => void;
  onNextKanji: () => void;
}

type PracticeStage = 'quiz' | 'summary';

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

  const [stage, setStage] = useState<PracticeStage>('quiz');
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

  useEffect(() => {
    let cancelled = false;
    void quizService
      .generateKanjiPracticeQuiz(kanji.character)
      .then((generated) => {
        if (cancelled || generated.length === 0) return;
        void startRound(async () => generated);
      });
    return () => {
      cancelled = true;
    };
  }, [quizService, kanji.character, startRound]);

  const handlePracticeAgain = () => {
    resetSession();
    void startQuizRound();
  };

  const guidedDragOutcome = session.drawingOutcomes.find(
    (d) => d.type === 'drag-recall'
  );
  const missingOutcomes = session.drawingOutcomes.filter(
    (d) => d.type === 'missing-component'
  );
  const guidedRecallOutcome = session.drawingOutcomes.find(
    (d) => d.type === 'guided-recall'
  );
  const fullRecallOutcome = session.drawingOutcomes.find(
    (d) => d.type === 'stroke-recall'
  );
  const cleanMissingCount = missingOutcomes.filter(
    (d) => !d.result.usedHint
  ).length;

  const totalSteps = Math.max(1, session.questions.length);
  const currentStepNumber = Math.min(session.cursor + 1, totalSteps);
  const progressValue = session.cursor + (session.isAnswered ? 1 : 0);

  const stageKey =
    stage === 'quiz' && session.currentQuestion
      ? `${session.roundKey}-${session.currentQuestion.id}`
      : 'summary';

  if (stage === 'summary') {
    return (
      <Card className="py-6 sm:py-8 rounded-2xl">
        <CardContent className="text-center space-y-6 py-2">
          <Award
            className="w-10 h-10 text-success mx-auto"
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold">
              {kanji.character} Practice Complete
            </h2>
            <div className="font-mono text-4xl font-semibold tabular-nums">
              {session.scorePercentage}%
            </div>
            <p className="text-base text-on-surface-subtle">
              Quiz:{' '}
              <span className="font-mono font-semibold tabular-nums text-on-surface">
                {session.correctCount} / {session.questions.length}
              </span>{' '}
              · Guided Drag:{' '}
              <span className="font-medium text-on-surface">
                {guidedDragOutcome ? 'Done' : 'Skipped'}
              </span>
              {missingOutcomes.length > 0 && (
                <>
                  {' '}
                  · Parts:{' '}
                  <span className="font-medium text-on-surface">
                    {cleanMissingCount}/{missingOutcomes.length} clean
                  </span>
                </>
              )}
              {guidedRecallOutcome && (
                <>
                  {' '}
                  · Guided Recall:{' '}
                  <span className="font-medium text-on-surface">
                    {guidedRecallOutcome.result.totalMistakes === 0
                      ? 'Clean'
                      : `${guidedRecallOutcome.result.totalMistakes} ${guidedRecallOutcome.result.totalMistakes === 1 ? 'miss' : 'misses'}`}
                  </span>
                </>
              )}
              {fullRecallOutcome && (
                <>
                  {' '}
                  · Stroke Recall:{' '}
                  <span className="font-medium text-on-surface">
                    {fullRecallOutcome.result.usedHint ? 'With hint' : 'Clean'}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="max-w-lg mx-auto rounded-xl border border-outline-subtle bg-surface-high/40 p-4 text-left space-y-1">
            <div className="text-sm font-medium text-on-surface-subtle">
              {kanji.meanings.join(' / ')} · On:{' '}
              {kanji.onyomi.join('、') || '—'} · Kun:{' '}
              {kanji.kunyomi.join('、') || '—'}
            </div>
            <p className="text-sm text-on-surface-subtle">
              Radical {kanji.radical} · {kanji.strokeCount} strokes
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
                  ? 'border border-info/40 text-info'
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
                  ? 'border border-success/40 text-success'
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
              <RotateCcw className="size-4" aria-hidden="true" />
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
      progressMax={totalSteps}
      progressLabel={
        session.questions.length > 0
          ? `${currentStepNumber} / ${session.questions.length}`
          : '—'
      }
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
      footerTone={getQuizFooterTone(session)}
      footer={
        session.currentQuestion ? (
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
      {session.currentQuestion ? (
        <AnimatePresence mode="wait">
          <motion.div
            key={stageKey}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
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
          </motion.div>
        </AnimatePresence>
      ) : (
        <p className="text-center text-base text-on-surface-subtle">
          Preparing practice quiz...
        </p>
      )}
    </QuizSessionShell>
  );
}
