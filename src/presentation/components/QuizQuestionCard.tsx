import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckCircle2, PenLine, XCircle } from 'lucide-react';
import type { QuizQuestion } from '@/domain/entities/quiz';
import { KanjiStrokePlayer } from '@/presentation/components/KanjiStrokePlayer';
import {
  StrokeRecallQuizPad,
  type StrokeRecallResult,
} from '@/presentation/components/StrokeRecallQuizPad';
import {
  areQuizOptionsJapanese,
  formatQuizExplanation,
  getQuizPromptLabel,
  isQuizPromptJapanese,
} from '@/presentation/utils/quizUi';

interface QuizQuestionCardProps {
  question: QuizQuestion;
  questionKey: string;
  selectedOptionId: string | null;
  strokeOutcome: StrokeRecallResult | null;
  isLastQuestion: boolean;
  finishLabel: string;
  showStrokePreviewButton?: boolean;
  onSelectOption: (optionId: string) => void;
  onStrokeComplete: (result: StrokeRecallResult) => void;
  onNext: () => void;
}

function QuizQuestionBody({
  question,
  questionKey,
  selectedOptionId,
  strokeOutcome,
  isLastQuestion,
  finishLabel,
  showStrokePreviewButton = true,
  onSelectOption,
  onStrokeComplete,
  onNext,
}: QuizQuestionCardProps) {
  const [showStrokes, setShowStrokes] = useState(false);
  const isAnswered = selectedOptionId !== null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      <div className="text-center space-y-3 py-2">
        <p className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
          {getQuizPromptLabel(question.type)}
        </p>
        <div
          className={
            isQuizPromptJapanese(question.type)
              ? 'font-display text-6xl sm:text-7xl font-bold tracking-tight select-none'
              : 'font-display text-2xl sm:text-3xl font-bold tracking-tight'
          }
        >
          {question.promptText}
        </div>
      </div>

      {question.type === 'stroke-recall' ? (
        <StrokeRecallQuizPad
          key={`recall-${questionKey}`}
          character={question.kanjiCharacter}
          onComplete={onStrokeComplete}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {question.options.map((opt, idx) => {
            const isCorrectOpt = opt.id === question.correctOptionId;
            const isSelectedOpt = opt.id === selectedOptionId;

            let buttonClasses =
              'border-[#D8D2C5] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] hover:border-[#2B4C7E]';
            if (isAnswered) {
              if (isCorrectOpt) {
                buttonClasses =
                  'border-[#2E7D5B] bg-[#2E7D5B]/12 text-[#2E7D5B] dark:text-[#57B389]';
              } else if (isSelectedOpt) {
                buttonClasses =
                  'border-[#C83E3B] bg-[#C83E3B]/12 text-[#C83E3B] dark:text-[#F06B68]';
              } else {
                buttonClasses =
                  'border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4]/50 dark:bg-[#141311]/50 opacity-55';
              }
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={isAnswered}
                onClick={() => onSelectOption(opt.id)}
                className={`flex items-center justify-between gap-3 min-h-[56px] px-4 py-3 rounded-xl border text-left transition-colors ${buttonClasses}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-current/25 font-mono text-xs tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <span
                    className={
                      areQuizOptionsJapanese(question.type)
                        ? 'font-display text-xl sm:text-2xl font-bold truncate'
                        : 'text-sm font-semibold'
                    }
                  >
                    {opt.label}
                  </span>
                </div>

                {isAnswered && isCorrectOpt && (
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                )}
                {isAnswered && isSelectedOpt && !isCorrectOpt && (
                  <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {isAnswered ? (
        <div className="pt-4 border-t border-[#E5E1D8] dark:border-[#2C2A25] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div
                className={`text-xs font-semibold ${
                  selectedOptionId === question.correctOptionId
                    ? 'text-[#2E7D5B] dark:text-[#57B389]'
                    : 'text-[#C83E3B] dark:text-[#F06B68]'
                }`}
              >
                {question.type === 'stroke-recall'
                  ? strokeOutcome?.usedHint
                    ? `Completed with hint (${strokeOutcome.totalMistakes} misses)`
                    : 'Drawn cleanly!'
                  : selectedOptionId === question.correctOptionId
                    ? 'Correct!'
                    : 'Incorrect'}
              </div>
              <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                {formatQuizExplanation(question)}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {showStrokePreviewButton && question.type !== 'stroke-recall' && (
                <button
                  type="button"
                  onClick={() => setShowStrokes((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors"
                >
                  <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showStrokes ? 'Hide Strokes' : 'Strokes'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onNext}
                className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-[#1C1B19] dark:bg-[#F3EFE6] text-white dark:text-[#1C1B19] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <span>{isLastQuestion ? finishLabel : 'Next Question'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {showStrokes &&
            showStrokePreviewButton &&
            question.type !== 'stroke-recall' && (
              <div className="pt-2">
                <KanjiStrokePlayer
                  key={`stroke-preview-${questionKey}`}
                  character={question.kanjiCharacter}
                  autoPlay={true}
                  compact={true}
                />
              </div>
            )}
        </div>
      ) : (
        <p className="text-center text-xs text-[#6E695F] dark:text-[#A39E93]">
          {question.type === 'stroke-recall'
            ? 'Draw each stroke in order — matched strokes snap into ink, and a hint appears on your 3rd miss.'
            : 'Tip: Press keys 1–4 to answer, then Enter for the next question.'}
        </p>
      )}
    </motion.div>
  );
}

export function QuizQuestionCard(props: QuizQuestionCardProps) {
  return (
    <AnimatePresence mode="wait">
      <QuizQuestionBody key={props.questionKey} {...props} />
    </AnimatePresence>
  );
}
