import { useEffect, useState, type ReactNode } from 'react';
import {
  CheckCircle2,
  PenLine,
  SkipForward,
  X,
  XCircle,
} from 'lucide-react';
import type { QuizQuestion } from '@/domain/entities/quiz';
import { KanjiStrokePlayer } from '@/presentation/components/stroke/KanjiStrokePlayer';
import type { StrokeRecallResult } from '@/presentation/components/stroke/StrokeRecallQuizPad';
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
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Progress,
  ScrollArea,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/presentation/components/ui/primitives';
import { useMediaQuery } from '@/presentation/hooks/useMediaQuery';
import { cn } from '@/presentation/utils/cn';
import { formatQuizExplanation } from '@/presentation/utils/quizUi';

export type QuizFooterTone = 'neutral' | 'correct' | 'incorrect' | 'skipped';

export function getQuizFooterTone({
  isAnswered,
  isCorrect,
  wasSkipped,
}: {
  isAnswered: boolean;
  isCorrect: boolean;
  wasSkipped: boolean;
}): QuizFooterTone {
  if (!isAnswered) return 'neutral';
  if (wasSkipped) return 'skipped';
  return isCorrect ? 'correct' : 'incorrect';
}

const FOOTER_TONE_CLASSES: Record<QuizFooterTone, string> = {
  neutral: 'bg-surface-low border-outline-subtle',
  correct:
    'bg-success/12 border-success/35',
  incorrect:
    'bg-danger/12 border-danger/35',
  skipped: 'bg-surface-high/80 border-outline-subtle',
};

interface QuizSessionShellProps {
  progressValue: number;
  progressMax: number;
  progressLabel: string;
  progressAriaLabel?: string;
  onExit?: () => void;
  exitDialogOpen?: boolean;
  onExitDialogOpenChange?: (open: boolean) => void;
  exitTitle?: string;
  exitDescription?: string;
  exitCancelLabel?: string;
  exitConfirmLabel?: string;
  onConfirmExit?: () => void;
  bodyClassName?: string;
  footerTone?: QuizFooterTone;
  footer: ReactNode;
  children: ReactNode;
}

export function QuizSessionShell({
  progressValue,
  progressMax,
  progressLabel,
  progressAriaLabel = 'Quiz progress',
  onExit,
  exitDialogOpen = false,
  onExitDialogOpenChange,
  exitTitle = 'Exit session?',
  exitDescription = 'Your progress in this session will be lost.',
  exitCancelLabel = 'Keep Going',
  exitConfirmLabel = 'Exit',
  onConfirmExit,
  bodyClassName,
  footerTone = 'neutral',
  footer,
  children,
}: QuizSessionShellProps) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const exitButton = (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Exit session"
      onPress={onExit}
      className="size-10 shrink-0 text-on-surface-subtle hover:text-on-surface"
    >
      <X className="size-5" aria-hidden="true" />
    </Button>
  );

  return (
    <div className="fixed inset-0 z-[45] bg-surface-low flex flex-col">
      <header className="shrink-0 w-full max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3 sm:gap-5">
        {onExit ? (
          exitButton
        ) : (
          <AlertDialog
            isOpen={exitDialogOpen}
            onOpenChange={onExitDialogOpenChange}
          >
            {exitButton}
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{exitTitle}</AlertDialogTitle>
                <AlertDialogDescription>{exitDescription}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{exitCancelLabel}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onPress={onConfirmExit}>
                  {exitConfirmLabel}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        <Progress
          aria-label={progressAriaLabel}
          value={progressValue}
          maxValue={Math.max(1, progressMax)}
          className="flex-1 h-3 rounded-full bg-surface-high"
          indicatorClassName="bg-[#A92F25] rounded-full"
        />

        <span className="font-mono text-base font-semibold tabular-nums text-on-surface-subtle whitespace-nowrap shrink-0">
          {progressLabel}
        </span>
      </header>

      <ScrollArea className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
        <div
          className={cn(
            'w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 min-h-full flex flex-col justify-center',
            bodyClassName
          )}
        >
          {children}
        </div>
      </ScrollArea>

      <footer
        className={cn(
          'shrink-0 border-t transition-colors duration-200 pb-[env(safe-area-inset-bottom)]',
          FOOTER_TONE_CLASSES[footerTone]
        )}
      >
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
          {footer}
        </div>
      </footer>
    </div>
  );
}

interface QuizSessionFooterProps {
  question: QuizQuestion;
  questionKey: string;
  isAnswered: boolean;
  isCorrect: boolean;
  wasSkipped: boolean;
  canCheck: boolean;
  strokeOutcome: StrokeRecallResult | null;
  isLastQuestion: boolean;
  finishLabel: string;
  showStrokePreviewButton?: boolean;
  onSkip: () => void;
  onCheck: () => void;
  onContinue: () => void;
}

export function QuizSessionFooter({
  question,
  questionKey,
  isAnswered,
  isCorrect,
  wasSkipped,
  canCheck,
  strokeOutcome,
  isLastQuestion,
  finishLabel,
  showStrokePreviewButton = true,
  onSkip,
  onCheck,
  onContinue,
}: QuizSessionFooterProps) {
  const [strokesOpen, setStrokesOpen] = useState(false);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const isDrawingQuestion =
    question.type === 'stroke-recall' ||
    question.type === 'guided-recall' ||
    question.type === 'drag-recall' ||
    question.type === 'missing-component';

  if (!isAnswered) {
    return (
      <div className="flex items-center justify-between gap-4">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onPress={onSkip}
          className="min-h-[48px] px-6 text-base font-semibold"
        >
          Skip
        </Button>

        <Button
          type="button"
          size="lg"
          isDisabled={!canCheck}
          onPress={onCheck}
          className="min-h-[48px] px-7 text-base font-semibold bg-[#2E7D5B] hover:bg-[#256649] text-white disabled:bg-surface-high disabled:text-on-surface-subtle data-disabled:bg-surface-high data-disabled:text-on-surface-subtle data-disabled:opacity-100"
        >
          Check
        </Button>
      </div>
    );
  }

  let heading = isCorrect ? 'Correct!' : 'Incorrect';
  if (wasSkipped) {
    heading = 'Skipped';
  } else if (isDrawingQuestion) {
    heading =
      question.type === 'drag-recall'
        ? 'Guided drag complete!'
        : strokeOutcome?.usedHint
          ? `Completed with hint (${strokeOutcome.totalMistakes} misses)`
          : strokeOutcome?.missingElement
            ? `Missing part (${strokeOutcome.missingElement}) filled cleanly!`
            : 'Drawn cleanly!';
  }

  const toneTextClass = wasSkipped
    ? 'text-on-surface'
    : isCorrect
      ? 'text-success'
      : 'text-danger';

  const continueButtonClass = wasSkipped
    ? 'bg-primary hover:bg-primary/90 text-on-primary'
    : isCorrect
      ? 'bg-[#2E7D5B] hover:bg-[#256649] text-white'
      : 'bg-[#A92F25] hover:bg-[#8E261E] text-white';

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={cn(
              'shrink-0 mt-0.5 flex size-9 items-center justify-center rounded-full bg-surface-low/80',
              toneTextClass
            )}
          >
            {wasSkipped ? (
              <SkipForward className="size-5" aria-hidden="true" />
            ) : isCorrect ? (
              <CheckCircle2 className="size-5" aria-hidden="true" />
            ) : (
              <XCircle className="size-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className={cn('text-base font-bold leading-snug', toneTextClass)}>
              {heading}
            </div>
            <p className="text-sm sm:text-base text-on-surface/80 leading-snug">
              {formatQuizExplanation(question)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {showStrokePreviewButton && !isDrawingQuestion && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onPress={() => setStrokesOpen(true)}
              className="min-h-[48px] px-4 bg-surface-low/80 text-base font-medium"
            >
              <PenLine className="size-4" aria-hidden="true" />
              <span>Strokes</span>
            </Button>
          )}

          <Button
            type="button"
            size="lg"
            onPress={onContinue}
            className={cn(
              'flex-1 sm:flex-none min-h-[48px] px-7 text-base font-semibold',
              continueButtonClass
            )}
          >
            {isLastQuestion ? finishLabel : 'Continue'}
          </Button>
        </div>
      </div>

      {showStrokePreviewButton &&
        !isDrawingQuestion &&
        (isDesktop ? (
          <SheetContent
            isOpen={strokesOpen}
            onOpenChange={setStrokesOpen}
            side="right"
            aria-label={`Stroke order for ${question.kanjiCharacter}`}
          >
            <SheetHeader className="pt-5 pb-2">
              <SheetTitle className="font-display text-lg font-bold">
                {question.kanjiCharacter} Stroke Order
              </SheetTitle>
            </SheetHeader>
            <SheetBody className="flex justify-center pt-2 pb-8">
              <KanjiStrokePlayer
                key={`stroke-preview-${questionKey}`}
                character={question.kanjiCharacter}
                autoPlay={true}
                compact={true}
              />
            </SheetBody>
          </SheetContent>
        ) : (
          <DrawerContent
            isOpen={strokesOpen}
            onOpenChange={setStrokesOpen}
            direction="bottom"
            aria-label={`Stroke order for ${question.kanjiCharacter}`}
          >
            <DrawerHeader className="flex-row items-center justify-between pt-2 pb-3">
              <DrawerTitle className="font-display text-lg font-bold">
                {question.kanjiCharacter} Stroke Order
              </DrawerTitle>
              <DrawerClose
                aria-label="Close stroke order"
                className="inline-flex size-10 items-center justify-center rounded-md text-on-surface-subtle hover:bg-accent hover:text-on-accent outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X className="size-5" aria-hidden="true" />
              </DrawerClose>
            </DrawerHeader>
            <DrawerBody className="flex justify-center pb-8">
              <KanjiStrokePlayer
                key={`stroke-preview-${questionKey}`}
                character={question.kanjiCharacter}
                autoPlay={true}
                compact={true}
              />
            </DrawerBody>
          </DrawerContent>
        ))}
    </>
  );
}
