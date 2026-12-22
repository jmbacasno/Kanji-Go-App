import { useCallback, useState } from 'react';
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
import { GuidedStrokeDragPad } from '@/presentation/components/GuidedStrokeDragPad';
import { QuizQuestionCard } from '@/presentation/components/QuizQuestionCard';
import {
  useSettingsQuery,
  useUpdateSettings,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useQuizSession } from '@/presentation/hooks/useQuizSession';
import { QUIZ_TYPE_LABELS } from '@/presentation/utils/quizUi';

interface KanjiPracticePanelProps {
  kanji: KanjiEntry;
  currentStatus: MasteryStatus;
  onSetStatus: (status: MasteryStatus) => Promise<void>;
  onRecordPractice: (answeredCount: number) => Promise<void>;
  onNextKanji: () => void;
}

type PracticeStage = 'guided' | 'quiz' | 'summary';

const PRACTICE_QUIZ_COUNT = 5;

export function KanjiPracticePanel({
  kanji,
  currentStatus,
  onSetStatus,
  onRecordPractice,
  onNextKanji,
}: KanjiPracticePanelProps) {
  const { quizService } = useAppServices();
  const { settings } = useSettingsQuery();
  const { mutateAsync: updateSettings } = useUpdateSettings();
  const soundEnabled = settings.soundEnabled ?? true;

  const [guidedRoundKey, setGuidedRoundKey] = useState(0);
  const [stage, setStage] = useState<PracticeStage>('guided');
  const [guidedDone, setGuidedDone] = useState(false);

  const session = useQuizSession({
    soundEnabled,
    keyboardActive: stage === 'quiz',
    onComplete: async ({ questionCount }) => {
      await onRecordPractice(questionCount);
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

  const quizLength = session.questions.length || PRACTICE_QUIZ_COUNT;
  const totalSteps = 1 + quizLength;
  const currentStepNumber =
    stage === 'guided' ? 1 : stage === 'quiz' ? 2 + session.cursor : totalSteps;

  return (
    <div className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5A52] dark:text-[#A39E93]">
          <span className="font-mono tabular-nums">
            {stage === 'summary'
              ? `Practice Complete (${totalSteps}/${totalSteps})`
              : stage === 'guided'
                ? `Step 1 of ${totalSteps}`
                : `Quiz ${session.cursor + 1} of ${quizLength}`}{' '}
            ·{' '}
            <span className="font-sans font-medium text-[#1C1B19] dark:text-[#F3EFE6]">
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
            <button
              type="button"
              onClick={() => {
                void updateSettings({ soundEnabled: !soundEnabled });
              }}
              aria-pressed={soundEnabled}
              aria-label={
                soundEnabled
                  ? 'Mute quiz sound effects'
                  : 'Unmute quiz sound effects'
              }
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors"
            >
              {soundEnabled ? (
                <Volume2
                  className="w-3.5 h-3.5 text-[#2E7D5B] dark:text-[#57B389]"
                  aria-hidden="true"
                />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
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
                Grab the red arrow guide and drag it along each stroke in order. Next, test yourself with a 5-question quiz covering meaning, reading, words in context, and drawing strokes from memory.
              </p>
            </div>

            <div className="pt-4 border-t border-[#E5E1D8] dark:border-[#2C2A25] flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={session.isStarting}
                onClick={() => {
                  void startQuizRound();
                }}
                className={`inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg text-sm font-medium transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 ${
                  guidedDone
                    ? 'bg-[#C83E3B] text-white hover:bg-[#AE322F]'
                    : 'border border-[#D8D2C5] dark:border-[#2C2A25] hover:bg-[#FAF8F4] dark:hover:bg-[#22201D]'
                }`}
              >
                <span>
                  {guidedDone
                    ? `Start Quiz (${PRACTICE_QUIZ_COUNT} Questions)`
                    : 'Skip to Quiz'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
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
              {session.strokeOutcome && (
                <>
                  {' '}
                  · Stroke Recall:{' '}
                  <span className="font-medium text-[#1C1B19] dark:text-[#F3EFE6]">
                    {session.strokeOutcome.usedHint ? 'With hint' : 'Clean'}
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
            <button
              type="button"
              onClick={() => {
                void onSetStatus('learning');
              }}
              className={`h-10 px-3 rounded-lg border text-xs font-medium transition-colors ${
                currentStatus === 'learning'
                  ? 'border-[#2B4C7E] bg-[#2B4C7E]/10 text-[#2B4C7E] dark:text-[#6D94CE]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25] hover:bg-[#FAF8F4] dark:hover:bg-[#22201D]'
              }`}
            >
              Mark Learning
            </button>
            <button
              type="button"
              onClick={() => {
                void onSetStatus('mastered');
              }}
              className={`h-10 px-3 rounded-lg border text-xs font-medium transition-colors ${
                currentStatus === 'mastered'
                  ? 'border-[#2E7D5B] bg-[#2E7D5B]/10 text-[#2E7D5B] dark:text-[#57B389]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25] hover:bg-[#FAF8F4] dark:hover:bg-[#22201D]'
              }`}
            >
              Mark Mastered
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={session.isStarting}
              onClick={() => {
                void startQuizRound();
              }}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#1C1B19] dark:bg-[#F3EFE6] text-white dark:text-[#1C1B19] text-sm font-medium hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Retake Quiz</span>
            </button>

            <button
              type="button"
              onClick={handlePracticeAgain}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-sm font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Practice Again</span>
            </button>

            <button
              type="button"
              onClick={onNextKanji}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#C83E3B] text-sm font-medium text-white hover:bg-[#AE322F] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Next Kanji</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
