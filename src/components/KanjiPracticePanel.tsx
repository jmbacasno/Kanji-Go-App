import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Compass,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GuidedStrokeDragPad } from '@/components/GuidedStrokeDragPad';
import { QuizQuestionCard } from '@/components/QuizQuestionCard';
import type { StrokeRecallResult } from '@/components/StrokeRecallQuizPad';
import { JOYO_KANJI_LIST } from '@/data/kanjiDataset';
import { generateSingleKanjiPracticeQuestions } from '@/services/quizEngine';
import {
  playCorrectSound,
  playIncorrectSound,
  playQuizCompleteSound,
} from '@/services/soundEffects';
import { useKanjiStore } from '@/store/useKanjiStore';
import type { KanjiEntry, MasteryStatus, QuizQuestion } from '@/types/kanji';

interface KanjiPracticePanelProps {
  kanji: KanjiEntry;
  currentStatus: MasteryStatus;
  onSetStatus: (status: MasteryStatus) => Promise<void>;
  onRecordPractice: () => Promise<void>;
  onNextKanji: () => void;
}

type PracticeStage = 'guided' | 'quiz' | 'summary';

export function KanjiPracticePanel({
  kanji,
  currentStatus,
  onSetStatus,
  onRecordPractice,
  onNextKanji,
}: KanjiPracticePanelProps) {
  const soundEnabled = useKanjiStore((s) => s.settings.soundEnabled ?? true);
  const updateSettings = useKanjiStore((s) => s.updateSettings);

  const [roundKey, setRoundKey] = useState(0);
  const [stage, setStage] = useState<PracticeStage>('guided');
  const [guidedDone, setGuidedDone] = useState(false);

  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    generateSingleKanjiPracticeQuestions(kanji, JOYO_KANJI_LIST)
  );
  const [qIndex, setQIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [strokeOutcome, setStrokeOutcome] = useState<StrokeRecallResult | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const currentQuestion = questions[qIndex] ?? null;
  const isAnswered = selectedOptionId !== null;
  const totalSteps = 1 + questions.length;
  const currentStepNumber =
    stage === 'guided' ? 1 : stage === 'quiz' ? 2 + qIndex : totalSteps;

  const handleSelectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion || selectedOptionId !== null) return;
      setSelectedOptionId(optionId);
      if (optionId === currentQuestion.correctOptionId) {
        playCorrectSound(soundEnabled);
        setCorrectCount((c) => c + 1);
      } else {
        playIncorrectSound(soundEnabled);
      }
    },
    [currentQuestion, selectedOptionId, soundEnabled]
  );

  const handleStrokeComplete = useCallback(
    (result: StrokeRecallResult) => {
      if (!currentQuestion || selectedOptionId !== null) return;
      setStrokeOutcome(result);
      if (!result.usedHint) {
        setSelectedOptionId('stroke-clean');
        setCorrectCount((c) => c + 1);
      } else {
        setSelectedOptionId('stroke-hint');
      }
    },
    [currentQuestion, selectedOptionId]
  );

  const handleNextQuestion = useCallback(async () => {
    if (!currentQuestion || selectedOptionId === null) return;

    if (qIndex + 1 >= questions.length) {
      playQuizCompleteSound(soundEnabled);
      await onRecordPractice();
      setStage('summary');
      return;
    }

    setQIndex((idx) => idx + 1);
    setSelectedOptionId(null);
    setStrokeOutcome(null);
  }, [
    currentQuestion,
    selectedOptionId,
    qIndex,
    questions.length,
    onRecordPractice,
    soundEnabled,
  ]);

  useEffect(() => {
    if (stage !== 'quiz' || !currentQuestion) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedOptionId === null && currentQuestion.type !== 'stroke-recall') {
        const idx = Number.parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(currentQuestion.options[idx].id);
        }
      } else if (
        selectedOptionId !== null &&
        (e.key === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        void handleNextQuestion();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, currentQuestion, selectedOptionId, handleSelectOption, handleNextQuestion]);

  const handlePracticeAgain = () => {
    setRoundKey((k) => k + 1);
    setStage('guided');
    setGuidedDone(false);
    setQuestions(generateSingleKanjiPracticeQuestions(kanji, JOYO_KANJI_LIST));
    setQIndex(0);
    setSelectedOptionId(null);
    setStrokeOutcome(null);
    setCorrectCount(0);
  };

  return (
    <div className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 sm:p-8 space-y-6">
      {/* Top Progress & Live Score Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5A52] dark:text-[#A39E93]">
          <span className="font-mono tabular-nums">
            {stage === 'summary'
              ? `Practice Complete (${totalSteps}/${totalSteps})`
              : stage === 'guided'
                ? `Step 1 of ${totalSteps}`
                : `Quiz ${qIndex + 1} of ${questions.length}`}{' '}
            ·{' '}
            <span className="font-sans font-medium text-[#1C1B19] dark:text-[#F3EFE6]">
              {stage === 'guided'
                ? 'Guided Stroke Drag'
                : stage === 'quiz' && currentQuestion
                  ? currentQuestion.typeLabel
                  : 'Summary'}
            </span>
          </span>

          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums">
              Quiz Score: {correctCount} /{' '}
              {stage === 'quiz' ? qIndex + (isAnswered ? 1 : 0) : questions.length}
            </span>
            <button
              type="button"
              onClick={() => {
                void updateSettings({ soundEnabled: !soundEnabled });
              }}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? 'Mute quiz sound effects' : 'Unmute quiz sound effects'}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#2E7D5B] dark:text-[#57B389]" aria-hidden="true" />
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

      {/* Stage 1: Guided Stroke Drag (Warm-up Arrow along KanjiVG strokes) */}
      {stage === 'guided' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 flex flex-col items-center">
            <GuidedStrokeDragPad
              key={`${kanji.id}-guided-${roundKey}`}
              character={kanji.character}
              onComplete={() => setGuidedDone(true)}
            />
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                <Compass className="w-3.5 h-3.5 text-[#C83E3B]" aria-hidden="true" />
                <span>Warm-up · Guided Trace ({kanji.jlptLevel})</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">
                Drag Along {kanji.character} ({kanji.strokeCount} strokes)
              </h2>
              <p className="text-sm text-[#5E5A52] dark:text-[#A39E93] leading-relaxed">
                Grab the red arrow guide and drag it along each stroke in order. Next, test yourself with a 5-question quiz covering meaning, reading, words in context, and drawing strokes from memory.
              </p>
            </div>

            <div className="pt-4 border-t border-[#E5E1D8] dark:border-[#2C2A25] flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setStage('quiz')}
                className={`inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  guidedDone
                    ? 'bg-[#C83E3B] text-white hover:bg-[#AE322F]'
                    : 'border border-[#D8D2C5] dark:border-[#2C2A25] hover:bg-[#FAF8F4] dark:hover:bg-[#22201D]'
                }`}
              >
                <span>
                  {guidedDone
                    ? `Start Quiz (${questions.length} Questions)`
                    : 'Skip to Quiz'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage 2: 5-Question Quiz (Meaning, Reading, Words, and Stroke Recall) */}
      {stage === 'quiz' && currentQuestion && (
        <QuizQuestionCard
          question={currentQuestion}
          questionKey={`${roundKey}-${currentQuestion.id}`}
          selectedOptionId={selectedOptionId}
          strokeOutcome={strokeOutcome}
          isLastQuestion={qIndex + 1 >= questions.length}
          finishLabel="Finish Practice"
          onSelectOption={handleSelectOption}
          onStrokeComplete={handleStrokeComplete}
          onNext={() => {
            void handleNextQuestion();
          }}
        />
      )}

      {/* Stage 3: Summary */}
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
              {questions.length > 0
                ? Math.round((correctCount / questions.length) * 100)
                : 0}
              %
            </div>
            <p className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
              Quiz:{' '}
              <span className="font-mono font-semibold tabular-nums">
                {correctCount} / {questions.length}
              </span>{' '}
              · Guided Trace:{' '}
              <span className="font-medium text-[#1C1B19] dark:text-[#F3EFE6]">
                {guidedDone ? 'Done' : 'Skipped'}
              </span>
              {strokeOutcome && (
                <>
                  {' '}
                  · Stroke Recall:{' '}
                  <span className="font-medium text-[#1C1B19] dark:text-[#F3EFE6]">
                    {strokeOutcome.usedHint ? 'With hint' : 'Clean'}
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
            <p className="text-xs leading-relaxed">{kanji.mnemonic}</p>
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
              onClick={handlePracticeAgain}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-sm font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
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
