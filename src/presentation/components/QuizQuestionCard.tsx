import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type {
  MissingComponentQuestion,
  QuizQuestion,
  StrokeRecallQuestion,
} from '@/domain/entities/quiz';
import { GuidedStrokeDragPad } from '@/presentation/features/kanji-detail/components/GuidedStrokeDragPad';
import {
  StrokeRecallQuizPad,
  type StrokeRecallResult,
} from '@/presentation/components/stroke/StrokeRecallQuizPad';
import { Button } from '@/presentation/components/ui/primitives';
import {
  areQuizOptionsJapanese,
  getQuizPromptLabel,
  isQuizPromptJapanese,
} from '@/presentation/utils/quizUi';

interface QuizQuestionCardProps {
  question: QuizQuestion;
  questionKey: string;
  draftOptionId: string | null;
  selectedOptionId: string | null;
  wasSkipped?: boolean;
  animateTransition?: boolean;
  onSelectOption: (optionId: string) => void;
  onStrokeComplete: (result: StrokeRecallResult) => void;
}

function isDrawingQuestion(
  question: QuizQuestion
): question is StrokeRecallQuestion | MissingComponentQuestion {
  return (
    question.type === 'stroke-recall' ||
    question.type === 'guided-recall' ||
    question.type === 'drag-recall' ||
    question.type === 'missing-component'
  );
}

function QuizQuestionBody({
  question,
  questionKey,
  draftOptionId,
  selectedOptionId,
  wasSkipped = false,
  onSelectOption,
  onStrokeComplete,
}: QuizQuestionCardProps) {
  const isAnswered = selectedOptionId !== null;

  const isSingleKanjiPrompt = question.type === 'kanji-to-meaning';
  const promptClassName = isSingleKanjiPrompt
    ? 'font-kanji text-8xl sm:text-9xl font-bold leading-none text-on-surface select-none'
    : isQuizPromptJapanese(question.type)
      ? 'font-kanji text-5xl sm:text-6xl font-bold tracking-tight text-on-surface select-none'
      : 'font-display text-2xl sm:text-3xl font-bold tracking-tight text-on-surface text-balance';

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-center justify-center text-center gap-4">
        <p className="text-base font-semibold text-on-surface-subtle">
          {getQuizPromptLabel(question.type)}
        </p>
        <div className={promptClassName}>{question.promptText}</div>
      </div>

      {isDrawingQuestion(question) ? (
        question.type === 'drag-recall' ? (
          <div className="space-y-4">
            <GuidedStrokeDragPad
              key={`drag-recall-${questionKey}`}
              character={question.kanjiCharacter}
              onComplete={(totalStrokes) =>
                onStrokeComplete({
                  totalStrokes,
                  totalMistakes: 0,
                  usedHint: false,
                })
              }
            />
            {!isAnswered && (
              <p className="text-center text-sm text-on-surface-subtle">
                Drag the arrow along each stroke in order to build muscle memory.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <StrokeRecallQuizPad
              key={`recall-${questionKey}`}
              character={question.kanjiCharacter}
              missingComponentMode={question.type === 'missing-component'}
              guidedMode={question.type === 'guided-recall'}
              targetGroupIndex={
                question.type === 'missing-component'
                  ? question.targetGroupIndex
                  : undefined
              }
              selectionSeed={questionKey}
              onComplete={onStrokeComplete}
            />
            {!isAnswered && (
              <p className="text-center text-sm text-on-surface-subtle">
                {question.type === 'missing-component'
                  ? 'Fill the dashed area by drawing the missing strokes in order — tap Clue for a component hint.'
                  : question.type === 'guided-recall'
                    ? 'Follow the arrow and dashed guide for each stroke in order — matched strokes snap into ink.'
                    : 'Draw each stroke in order — matched strokes snap into ink, and a hint appears on your 3rd miss.'}
              </p>
            )}
          </div>
        )
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {question.options.map((opt, idx) => {
              const isCorrectOpt = opt.id === question.correctOptionId;
              const isDraftOpt = !isAnswered && opt.id === draftOptionId;
              const isCheckedOpt = isAnswered && opt.id === selectedOptionId;

              let buttonClasses =
                'border-2 border-outline-subtle bg-surface hover:bg-surface-high/40 hover:border-outline-subtle/80';
              if (isDraftOpt) {
                buttonClasses =
                  'border-2 border-info bg-info-container text-on-info-container hover:bg-info/15';
              } else if (isAnswered) {
                if (isCorrectOpt) {
                  buttonClasses =
                    'border-2 border-success bg-success/12 text-success opacity-100 data-disabled:opacity-100';
                } else if (isCheckedOpt && !wasSkipped) {
                  buttonClasses =
                    'border-2 border-danger bg-danger/12 text-danger opacity-100 data-disabled:opacity-100';
                } else {
                  buttonClasses =
                    'border-2 border-outline-subtle bg-surface-high/20 opacity-50 data-disabled:opacity-50';
                }
              }

              return (
                <Button
                  key={opt.id}
                  type="button"
                  variant="outline"
                  isDisabled={isAnswered}
                  aria-pressed={isDraftOpt || isCheckedOpt}
                  onPress={() => onSelectOption(opt.id)}
                  className={`h-auto justify-between gap-3 min-h-[64px] px-4 py-3.5 rounded-2xl text-left whitespace-normal transition-colors ${buttonClasses}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border font-mono text-sm tabular-nums shrink-0 ${
                        isDraftOpt
                          ? 'border-info/40'
                          : 'border-current/20'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={
                        areQuizOptionsJapanese(question.type)
                          ? 'font-kanji text-xl sm:text-2xl font-bold truncate'
                          : 'text-base font-semibold'
                      }
                    >
                      {opt.label}
                    </span>
                  </div>

                  {isAnswered && isCorrectOpt && (
                    <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
                  )}
                  {isAnswered && isCheckedOpt && !isCorrectOpt && !wasSkipped && (
                    <XCircle className="size-5 shrink-0" aria-hidden="true" />
                  )}
                </Button>
              );
            })}
          </div>

          {!isAnswered && (
            <p className="hidden sm:block text-center text-sm text-on-surface-subtle pt-1">
              {draftOptionId
                ? 'Press Enter to check'
                : 'Press keys 1–4 to choose'}
            </p>
          )}
        </div>
      )}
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
