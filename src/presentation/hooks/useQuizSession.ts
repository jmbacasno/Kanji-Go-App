import { useCallback, useEffect, useState } from 'react';
import type { QuizQuestion } from '@/domain/entities/quiz';
import type { StrokeRecallResult } from '@/presentation/components/StrokeRecallQuizPad';
import {
  playCorrectSound,
  playIncorrectSound,
  playQuizCompleteSound,
} from '@/presentation/hooks/soundEffects';

export interface QuizSessionSummary {
  questionCount: number;
  correctCount: number;
  missedCharacters: string[];
  encounteredCharacters: string[];
}

interface UseQuizSessionOptions {
  soundEnabled: boolean;
  keyboardActive: boolean;
  onComplete: (summary: QuizSessionSummary) => Promise<void> | void;
}

export function useQuizSession({
  soundEnabled,
  keyboardActive,
  onComplete,
}: UseQuizSessionOptions) {
  const [roundKey, setRoundKey] = useState(0);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [cursor, setCursor] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [strokeOutcome, setStrokeOutcome] =
    useState<StrokeRecallResult | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedCharacters, setMissedCharacters] = useState<string[]>([]);
  const [isStarting, setIsStarting] = useState(false);

  const currentQuestion = questions[cursor] ?? null;
  const isAnswered = selectedOptionId !== null;
  const isLastQuestion = cursor + 1 >= questions.length;
  const answeredSoFar = cursor + (isAnswered ? 1 : 0);
  const scorePercentage =
    questions.length > 0
      ? Math.round((correctCount / questions.length) * 100)
      : 0;

  const startRound = useCallback(
    async (loader: () => Promise<QuizQuestion[]>): Promise<boolean> => {
      setIsStarting(true);
      try {
        const generated = await loader();
        if (generated.length === 0) return false;

        setRoundKey((k) => k + 1);
        setQuestions(generated);
        setCursor(0);
        setSelectedOptionId(null);
        setStrokeOutcome(null);
        setCorrectCount(0);
        setMissedCharacters([]);
        return true;
      } finally {
        setIsStarting(false);
      }
    },
    []
  );

  const resetSession = useCallback(() => {
    setQuestions([]);
    setCursor(0);
    setSelectedOptionId(null);
    setStrokeOutcome(null);
    setCorrectCount(0);
    setMissedCharacters([]);
  }, []);

  const handleSelectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion || selectedOptionId !== null) return;
      setSelectedOptionId(optionId);

      if (optionId === currentQuestion.correctOptionId) {
        playCorrectSound(soundEnabled);
        setCorrectCount((c) => c + 1);
      } else {
        playIncorrectSound(soundEnabled);
        setMissedCharacters((prev) =>
          prev.includes(currentQuestion.kanjiCharacter)
            ? prev
            : [...prev, currentQuestion.kanjiCharacter]
        );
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
        setMissedCharacters((prev) =>
          prev.includes(currentQuestion.kanjiCharacter)
            ? prev
            : [...prev, currentQuestion.kanjiCharacter]
        );
      }
    },
    [currentQuestion, selectedOptionId]
  );

  const handleNext = useCallback(async () => {
    if (!currentQuestion || selectedOptionId === null) return;

    if (cursor + 1 >= questions.length) {
      playQuizCompleteSound(soundEnabled);
      const encounteredCharacters = Array.from(
        new Set(questions.map((q) => q.kanjiCharacter))
      );
      await onComplete({
        questionCount: questions.length,
        correctCount,
        missedCharacters,
        encounteredCharacters,
      });
      return;
    }

    setCursor((c) => c + 1);
    setSelectedOptionId(null);
    setStrokeOutcome(null);
  }, [
    currentQuestion,
    selectedOptionId,
    cursor,
    questions,
    correctCount,
    missedCharacters,
    onComplete,
    soundEnabled,
  ]);

  useEffect(() => {
    if (!keyboardActive || !currentQuestion) return;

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
        void handleNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    keyboardActive,
    currentQuestion,
    selectedOptionId,
    handleSelectOption,
    handleNext,
  ]);

  return {
    roundKey,
    questions,
    cursor,
    currentQuestion,
    selectedOptionId,
    strokeOutcome,
    isAnswered,
    isLastQuestion,
    answeredSoFar,
    correctCount,
    scorePercentage,
    missedCharacters,
    isStarting,
    startRound,
    resetSession,
    handleSelectOption,
    handleStrokeComplete,
    handleNext,
  };
}
