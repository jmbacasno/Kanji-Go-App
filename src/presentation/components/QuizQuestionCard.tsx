import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckCircle2, PenLine, XCircle } from 'lucide-react';
import type { QuizQuestion } from '@/domain/entities/quiz';
import { KanjiStrokePlayer } from '@/presentation/components/stroke/KanjiStrokePlayer';
import {
  StrokeRecallQuizPad,
  type StrokeRecallResult,
} from '@/presentation/components/stroke/StrokeRecallQuizPad';
import { Button } from '@/presentation/components/ui/primitives';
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
  animateTransition?: boolean;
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

  const isDrawingQuestion =
    question.type === 'stroke-recall' ||
    question.type === 'missing-component';

  const isSingleKanjiPrompt = question.type === 'kanji-to-meaning';
  const promptClassName = isSingleKanjiPrompt
    ? 'font-display text-8xl sm:text-9xl font-bold leading-none text-card-foreground select-none'
    : isQuizPromptJapanese(question.type)
      ? 'font-display text-6xl sm:text-7xl font-bold tracking-tight text-card-foreground select-none'
      : 'font-display text-2xl sm:text-3xl font-bold tracking-tight text-card-foreground text-balance';

  return (
    <div className="flex-1 flex flex-col justify-between gap-6">
      <div
        className={
          isDrawingQuestion
            ? 'space-y-5'
            : 'my-auto py-8 flex flex-col items-center justify-center text-center gap-3'
        }
      >
        <div className="flex flex-col items-center justify-center text-center gap-3">
          <p className="text-xs font-medium text-muted-foreground">
            {getQuizPromptLabel(question.type)}
          </p>
          <div className={promptClassName}>{question.promptText}</div>
        </div>

        {isDrawingQuestion && (
          <StrokeRecallQuizPad
            key={`recall-${questionKey}`}
            character={question.kanjiCharacter}
            missingComponentMode={question.type === 'missing-component'}
            targetGroupIndex={question.targetGroupIndex}
            selectionSeed={questionKey}
            onComplete={onStrokeComplete}
          />
        )}
      </div>

      <div className="space-y-3 pt-4 border-t border-border">
        {!isDrawingQuestion && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {question.options.map((opt, idx) => {
              const isCorrectOpt = opt.id === question.correctOptionId;
              const isSelectedOpt = opt.id === selectedOptionId;

              let buttonClasses = 'bg-muted/30 hover:border-ring';
              if (isAnswered) {
                if (isCorrectOpt) {
                  buttonClasses =
                    'border-[#2E7D5B] bg-[#2E7D5B]/12 text-[#2E7D5B] dark:text-[#57B389] opacity-100 data-disabled:opacity-100';
                } else if (isSelectedOpt) {
                  buttonClasses =
                    'border-[#A92F25] bg-[#A92F25]/12 text-[#A92F25] dark:text-[#F06B68] opacity-100 data-disabled:opacity-100';
                } else {
                  buttonClasses = 'bg-muted/20 opacity-55';
                }
              }

              return (
                <Button
                  key={opt.id}
                  type="button"
                  variant="outline"
                  isDisabled={isAnswered}
                  onPress={() => onSelectOption(opt.id)}
                  className={`h-auto justify-between gap-3 min-h-[56px] px-4 py-3 rounded-xl text-left whitespace-normal ${buttonClasses}`}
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
                    <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
                  )}
                  {isAnswered && isSelectedOpt && !isCorrectOpt && (
                    <XCircle className="size-5 shrink-0" aria-hidden="true" />
                  )}
                </Button>
              );
            })}
          </div>
        )}

        {isAnswered ? (
          <div className="space-y-3 pt-1">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div
                  className={`text-xs font-semibold ${
                    selectedOptionId === question.correctOptionId
                      ? 'text-[#2E7D5B] dark:text-[#57B389]'
                      : 'text-[#A92F25] dark:text-[#F06B68]'
                  }`}
                >
                  {isDrawingQuestion
                    ? strokeOutcome?.usedHint
                      ? `Completed with hint (${strokeOutcome.totalMistakes} misses)`
                      : strokeOutcome?.missingElement
                        ? `Missing part (${strokeOutcome.missingElement}) filled cleanly!`
                        : 'Drawn cleanly!'
                    : selectedOptionId === question.correctOptionId
                      ? 'Correct!'
                      : 'Incorrect'}
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatQuizExplanation(question)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {showStrokePreviewButton && !isDrawingQuestion && (
                  <Button
                    type="button"
                    variant="outline"
                    onPress={() => setShowStrokes((v) => !v)}
                    className="min-h-[44px] px-3 text-xs font-medium"
                  >
                    <PenLine className="size-3.5" aria-hidden="true" />
                    <span>{showStrokes ? 'Hide Strokes' : 'Strokes'}</span>
                  </Button>
                )}

                <Button
                  type="button"
                  onPress={onNext}
                  className="min-h-[44px] px-4 text-sm font-semibold"
                >
                  <span>{isLastQuestion ? finishLabel : 'Next Question'}</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {showStrokes && showStrokePreviewButton && !isDrawingQuestion && (
              <div className="pt-2">
                <KanjiStrokePlayer
                  key={`stroke-preview-${questionKey}`}
                  character={question.kanjiCharacter}
                  autoPlay={true}
                  compact={true}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <span className="hidden sm:inline text-xs text-muted-foreground">
                Press Enter for {isLastQuestion ? finishLabel.toLowerCase() : 'next question'}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <span
              className={
                isDrawingQuestion
                  ? 'text-xs text-muted-foreground'
                  : 'hidden sm:inline text-xs text-muted-foreground'
              }
            >
              {question.type === 'missing-component'
                ? 'Fill the dashed area by drawing the missing strokes in order — tap Clue for a component hint.'
                : question.type === 'stroke-recall'
                  ? 'Draw each stroke in order — matched strokes snap into ink, and a hint appears on your 3rd miss.'
                  : 'Press keys 1–4 to answer'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function QuizQuestionCard({
  animateTransition = true,
  ...props
}: QuizQuestionCardProps) {
  if (!animateTransition) {
    return <QuizQuestionBody key={props.questionKey} {...props} />;
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={props.questionKey}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col"
      >
        <QuizQuestionBody {...props} />
      </motion.div>
    </AnimatePresence>
  );
}
