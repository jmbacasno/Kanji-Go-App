import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  Compass,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';
import type { QuizHistoryRecord } from '@/domain/entities/quiz';
import { GuidedStrokeDragPad } from '@/presentation/features/kanji-detail/components/GuidedStrokeDragPad';
import { QuizQuestionCard } from '@/presentation/components/QuizQuestionCard';
import {
  Button,
  Card,
  CardContent,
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
  onRecordPractice: (
    answeredCount: number,
    historyEntries: Omit<QuizHistoryRecord, 'id'>[]
  ) => Promise<void>;
  onNextKanji: () => void;
}

type PracticeStage = 'guided' | 'quiz' | 'summary';

const BASE_PRACTICE_QUIZ_COUNT = 4;

export function KanjiPracticePanel({
  kanji,
  currentStatus,
  onSetStatus,
  onRecordPractice,
  onNextKanji,
}: KanjiPracticePanelProps) {
  const { quizService } = useAppServices();
  const { user } = useUserQuery();
  const { mutateAsync: updateUser } = useUpdateUser();
  const soundEnabled = user.soundEnabled ?? true;

  const [guidedRoundKey, setGuidedRoundKey] = useState(0);
  const [stage, setStage] = useState<PracticeStage>('guided');
  const [guidedDone, setGuidedDone] = useState(false);

  const session = useQuizSession({
    soundEnabled,
    keyboardActive: stage === 'quiz',
    onComplete: async ({ sessionId, questionCount, answers }) => {
      const historyEntries: Omit<QuizHistoryRecord, 'id'>[] = answers.map(
        (a) => ({
          sessionId,
          character: a.character,
          quizSource: 'practice',
          quizType: a.quizType,
          isCorrect: a.isCorrect,
          answeredAt: a.answeredAt,
        })
      );
      await onRecordPractice(questionCount, historyEntries);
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

  return (
    <Card>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-mono tabular-nums">
              {stage === 'summary'
                ? `Practice Complete (${totalSteps}/${totalSteps})`
                : stage === 'guided'
                  ? `Step 1 of ${totalSteps}`
                  : `Quiz ${session.cursor + 1} of ${quizLength}`}{' '}
              ·{' '}
              <span className="font-sans font-medium text-foreground">
                {stage === 'guided'
                  ? 'Guided Stroke Drag'
                  : stage === 'quiz' && session.currentQuestion
                    ? QUIZ_TYPE_LABELS[session.currentQuestion.type]
                    : 'Summary'}
              </span>
            </span>

            <div className="flex items-center gap-3">
              <span className="font-mono tabular-nums">
                Quiz Score: {session.correctCount} /{' '}
                {stage === 'quiz' ? session.answeredSoFar : quizLength}
              </span>
              <Button
                type="button"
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
                className="text-xs"
              >
                {soundEnabled ? (
                  <Volume2
                    className="size-3.5 text-[#2E7D5B] dark:text-[#57B389]"
                    aria-hidden="true"
                  />
                ) : (
                  <VolumeX className="size-3.5" aria-hidden="true" />
                )}
                <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
              </Button>
            </div>
          </div>

        <div className="h-1.5 w-full bg-[#EFECE4] dark:bg-[#2C2A25] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#C83E3B] transition-all duration-200"
            style={{
              width: `${
                stage === 'summary' ? 100 : (currentStepNumber / totalSteps) * 100
              }%`,
            }}
          />
        </div>
      </div>

      {stage === 'guided' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 flex flex-col items-center">
            <GuidedStrokeDragPad
              key={`${kanji.character}-guided-${guidedRoundKey}`}
              character={kanji.character}
              onComplete={() => setGuidedDone(true)}
            />
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                <Compass
                  className="w-3.5 h-3.5 text-[#C83E3B]"
                  aria-hidden="true"
                />
                <span>Warm-up · Guided Trace ({kanji.level ?? `Grade ${kanji.grade}`})</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">
                Drag Along {kanji.character} ({kanji.strokes} strokes)
              </h2>
              <p className="text-sm text-[#5E5A52] dark:text-[#A39E93] leading-relaxed">
                {componentCount > 0
                  ? `Grab the red arrow guide and drag it along each stroke in order. Next, test yourself with a ${expectedQuizCount}-question quiz covering meaning, reading, words in context, all ${componentCount} missing components, and drawing the full kanji from memory.`
                  : `Grab the red arrow guide and drag it along each stroke in order. Next, test yourself with a ${expectedQuizCount}-question quiz covering meaning, reading, words in context, and drawing strokes from memory.`}
              </p>
            </div>

            <div className="pt-4 border-t border-border flex flex-wrap items-center gap-3">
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
                    ? `Start Quiz (${expectedQuizCount} Questions)`
                    : 'Skip to Quiz'}
                </span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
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
            <p className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
              Quiz:{' '}
              <span className="font-mono font-semibold tabular-nums">
                {session.correctCount} / {session.questions.length}
              </span>{' '}
              · Guided Trace:{' '}
              <span className="font-medium text-[#1C1B19] dark:text-[#F3EFE6]">
                {guidedDone ? 'Done' : 'Skipped'}
              </span>
              {missingOutcomes.length > 0 && (
                <>
                  {' '}
                  · Parts:{' '}
                  <span className="font-medium text-[#1C1B19] dark:text-[#F3EFE6]">
                    {cleanMissingCount}/{missingOutcomes.length} clean
                  </span>
                </>
              )}
              {fullRecallOutcome && (
                <>
                  {' '}
                  · Stroke Recall:{' '}
                  <span className="font-medium text-[#1C1B19] dark:text-[#F3EFE6]">
                    {fullRecallOutcome.result.usedHint ? 'With hint' : 'Clean'}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="max-w-lg mx-auto rounded-xl border border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] p-4 text-left space-y-1">
            <div className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
              {kanji.meanings.join(' / ')} · On: {kanji.onyomi.join('、') || '—'} · Kun:{' '}
              {kanji.kunyomi.join('、') || '—'}
            </div>
            <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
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
              variant="secondary"
              isDisabled={session.isStarting}
              onPress={() => {
                void startQuizRound();
              }}
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>Retake Quiz</span>
            </Button>

            <Button
              type="button"
              size="lg"
              variant="outline"
              onPress={handlePracticeAgain}
            >
              <Compass className="size-4" aria-hidden="true" />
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
  );
}
