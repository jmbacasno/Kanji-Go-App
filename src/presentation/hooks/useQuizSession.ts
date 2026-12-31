import { useCallback, useEffect, useState } from 'react';
import type {
  MissingComponentQuestion,
  QuizQuestion,
  QuizQuestionType,
  StrokeRecallQuestion,
} from '@/domain/entities/quiz';
import type { StrokeRecallResult } from '@/presentation/components/stroke/StrokeRecallQuizPad';
import {
  playCorrectSound,
  playIncorrectSound,
  playQuizCompleteSound,
} from '@/presentation/hooks/soundEffects';

function isDrawingQuizQuestion(
  question: QuizQuestion
): question is StrokeRecallQuestion | MissingComponentQuestion {
  return (
    question.type === 'stroke-recall' ||
    question.type === 'guided-recall' ||
    question.type === 'drag-recall' ||
    question.type === 'missing-component'
  );
}

export interface DrawingOutcome {
  type: 'stroke-recall' | 'guided-recall' | 'drag-recall' | 'missing-component';
  result: StrokeRecallResult;
}

export interface QuizRecordedAnswer {
  character: string;
  quizType: QuizQuestionType;
  isCorrect: boolean;
  answeredAt: number;
}

export interface QuizSessionSummary {
  sessionId: string;
  questionCount: number;
  correctCount: number;
  missedCharacters: string[];
  encounteredCharacters: string[];
  answers: QuizRecordedAnswer[];
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `quiz-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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
  const [sessionId, setSessionId] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [cursor, setCursor] = useState(0);
  const [draftOptionId, setDraftOptionId] = useState<string | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [wasSkipped, setWasSkipped] = useState(false);
  const [strokeOutcome, setStrokeOutcome] =
    useState<StrokeRecallResult | null>(null);
  const [drawingOutcomes, setDrawingOutcomes] = useState<DrawingOutcome[]>([]);
  const [answers, setAnswers] = useState<QuizRecordedAnswer[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedCharacters, setMissedCharacters] = useState<string[]>([]);
  const [isStarting, setIsStarting] = useState(false);

  const currentQuestion = questions[cursor] ?? null;
  const isDrawingQuestion =
    currentQuestion !== null && isDrawingQuizQuestion(currentQuestion);
  const isAnswered = selectedOptionId !== null;
  const isCorrect =
    currentQuestion !== null &&
    isAnswered &&
    !wasSkipped &&
    (isDrawingQuizQuestion(currentQuestion)
      ? strokeOutcome !== null && !strokeOutcome.usedHint
      : selectedOptionId === currentQuestion.correctOptionId);
  const canCheck = !isAnswered && !isDrawingQuestion && draftOptionId !== null;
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
        setSessionId(createSessionId());
        setQuestions(generated);
        setCursor(0);
        setDraftOptionId(null);
        setSelectedOptionId(null);
        setWasSkipped(false);
        setStrokeOutcome(null);
        setDrawingOutcomes([]);
        setAnswers([]);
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
    setSessionId('');
    setQuestions([]);
    setCursor(0);
    setDraftOptionId(null);
    setSelectedOptionId(null);
    setWasSkipped(false);
    setStrokeOutcome(null);
    setDrawingOutcomes([]);
    setAnswers([]);
    setCorrectCount(0);
    setMissedCharacters([]);
  }, []);

  const handleSelectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion || selectedOptionId !== null) return;
      setDraftOptionId(optionId);
    },
    [currentQuestion, selectedOptionId]
  );

  const handleCheck = useCallback(() => {
    if (
      !currentQuestion ||
      isDrawingQuizQuestion(currentQuestion) ||
      selectedOptionId !== null ||
      draftOptionId === null
    ) {
      return;
    }

    const correct = draftOptionId === currentQuestion.correctOptionId;
    setSelectedOptionId(draftOptionId);
    setWasSkipped(false);
    setAnswers((prev) => [
      ...prev,
      {
        character: currentQuestion.kanjiCharacter,
        quizType: currentQuestion.type,
        isCorrect: correct,
        answeredAt: Date.now(),
      },
    ]);

    if (correct) {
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
  }, [currentQuestion, selectedOptionId, draftOptionId, soundEnabled]);

  const handleSkip = useCallback(() => {
    if (!currentQuestion || selectedOptionId !== null) return;

    setDraftOptionId(null);
    setSelectedOptionId('skipped');
    setWasSkipped(true);
    setAnswers((prev) => [
      ...prev,
      {
        character: currentQuestion.kanjiCharacter,
        quizType: currentQuestion.type,
        isCorrect: false,
        answeredAt: Date.now(),
      },
    ]);
    setMissedCharacters((prev) =>
      prev.includes(currentQuestion.kanjiCharacter)
        ? prev
        : [...prev, currentQuestion.kanjiCharacter]
    );
  }, [currentQuestion, selectedOptionId]);

  const handleStrokeComplete = useCallback(
    (result: StrokeRecallResult) => {
      if (!currentQuestion || selectedOptionId !== null) return;
      const correct = !result.usedHint;
      setStrokeOutcome(result);
      setWasSkipped(false);
      if (isDrawingQuizQuestion(currentQuestion)) {
        const type = currentQuestion.type;
        setDrawingOutcomes((prev) => [...prev, { type, result }]);
      }
      setAnswers((prev) => [
        ...prev,
        {
          character: currentQuestion.kanjiCharacter,
          quizType: currentQuestion.type,
          isCorrect: correct,
          answeredAt: Date.now(),
        },
      ]);

      if (correct) {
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
        sessionId: sessionId || createSessionId(),
        questionCount: questions.length,
        correctCount,
        missedCharacters,
        encounteredCharacters,
        answers,
      });
      return;
    }

    setCursor((c) => c + 1);
    setDraftOptionId(null);
    setSelectedOptionId(null);
    setWasSkipped(false);
    setStrokeOutcome(null);
  }, [
    currentQuestion,
    selectedOptionId,
    cursor,
    questions,
    sessionId,
    correctCount,
    missedCharacters,
    answers,
    onComplete,
    soundEnabled,
  ]);

  useEffect(() => {
    if (!keyboardActive || !currentQuestion) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInteractiveTarget = Boolean(target?.closest('button, a, input, textarea'));

      if (selectedOptionId === null && !isDrawingQuizQuestion(currentQuestion)) {
        const idx = Number.parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(currentQuestion.options[idx].id);
          return;
        }
        if (e.key === 'Enter' && draftOptionId !== null) {
          e.preventDefault();
          handleCheck();
        }
      } else if (selectedOptionId !== null) {
        if (e.key === 'Enter' || (e.code === 'Space' && !isInteractiveTarget)) {
          e.preventDefault();
          void handleNext();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    keyboardActive,
    currentQuestion,
    isDrawingQuestion,
    draftOptionId,
    selectedOptionId,
    handleSelectOption,
    handleCheck,
    handleNext,
  ]);

  return {
    roundKey,
    questions,
    cursor,
    currentQuestion,
    draftOptionId,
    selectedOptionId,
    wasSkipped,
    strokeOutcome,
    drawingOutcomes,
    isAnswered,
    isCorrect,
    canCheck,
    isLastQuestion,
    answeredSoFar,
    correctCount,
    scorePercentage,
    missedCharacters,
    isStarting,
    startRound,
    resetSession,
    handleSelectOption,
    handleCheck,
    handleSkip,
    handleStrokeComplete,
    handleNext,
  };
}
