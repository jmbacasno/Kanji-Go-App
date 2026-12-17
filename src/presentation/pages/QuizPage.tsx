import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Award,
  BookmarkPlus,
  CheckCircle2,
  ListChecks,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type {
  QuizMode,
  QuizPoolFilter,
  QuizQuestion,
} from '@/domain/entities/quiz';
import { getKanjiRecord } from '@/domain/services/kanjiEngine';
import { generateQuizQuestions } from '@/domain/services/quizEngine';
import { QuizQuestionCard } from '@/presentation/components/QuizQuestionCard';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import type { StrokeRecallResult } from '@/presentation/components/StrokeRecallQuizPad';
import {
  playCorrectSound,
  playIncorrectSound,
  playQuizCompleteSound,
} from '@/presentation/hooks/soundEffects';
import { useAppServices } from '@/presentation/hooks/useAppServices';

const MODE_OPTIONS: {
  mode: QuizMode;
  title: string;
  description: string;
}[] = [
  {
    mode: 'mixed',
    title: 'Mixed Daily Quiz',
    description: 'Balances meaning, kanji, context word, and stroke recall questions.',
  },
  {
    mode: 'kanji-to-meaning',
    title: 'Kanji → Meaning',
    description: 'See a kanji and choose its English meaning.',
  },
  {
    mode: 'meaning-to-kanji',
    title: 'Meaning → Kanji',
    description: 'See an English meaning and pick the matching kanji.',
  },
  {
    mode: 'word-meaning',
    title: 'Word in Context (Meaning)',
    description: 'Read a compound Japanese word and choose what it means.',
  },
  {
    mode: 'word-reading',
    title: 'Word in Context (Reading)',
    description: 'Read a compound Japanese word and choose its kana reading.',
  },
  {
    mode: 'stroke-recall',
    title: 'Draw Kanji (Stroke Recall)',
    description: 'Draw each stroke from memory — snaps on match & hints after 3 misses.',
  },
];

const QUESTION_COUNTS = [5, 10, 20] as const;

type QuizPhase = 'setup' | 'active' | 'summary';

export function QuizPage() {
  const {
    kanjiList,
    progress,
    settings,
    updateSettings,
    recordQuizCompletion,
    addManyToStudyList,
  } = useAppServices();
  const soundEnabled = settings.soundEnabled ?? true;

  const [searchParams] = useSearchParams();
  const initialPool =
    searchParams.get('pool') === 'study-list' ? 'study-list' : 'all';

  const [mode, setMode] = useState<QuizMode>('mixed');
  const [poolFilter, setPoolFilter] = useState<QuizPoolFilter>(initialPool);
  const [questionCount, setQuestionCount] = useState<number>(10);

  const [phase, setPhase] = useState<QuizPhase>('setup');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [cursor, setCursor] = useState<number>(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [strokeOutcome, setStrokeOutcome] =
    useState<StrokeRecallResult | null>(null);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [queuedNotice, setQueuedNotice] = useState<number | null>(null);

  const poolCounts = useMemo(() => {
    let needsStudy = 0;
    let studyList = 0;
    for (const k of kanjiList) {
      const rec = getKanjiRecord(progress, k.id);
      if (rec.status !== 'mastered') needsStudy += 1;
      if (rec.inStudyList) studyList += 1;
    }
    return {
      all: kanjiList.length,
      needsStudy,
      studyList,
    };
  }, [kanjiList, progress]);

  const activePool = useMemo(() => {
    if (poolFilter === 'needs-study') {
      return kanjiList.filter(
        (k) => getKanjiRecord(progress, k.id).status !== 'mastered'
      );
    }
    if (poolFilter === 'study-list') {
      return kanjiList.filter(
        (k) => getKanjiRecord(progress, k.id).inStudyList
      );
    }
    return kanjiList;
  }, [kanjiList, poolFilter, progress]);

  const startQuiz = useCallback(() => {
    const generated = generateQuizQuestions(
      activePool,
      kanjiList,
      mode,
      questionCount
    );
    if (generated.length === 0) return;

    setQuestions(generated);
    setCursor(0);
    setSelectedOptionId(null);
    setStrokeOutcome(null);
    setCorrectCount(0);
    setMissedIds([]);
    setQueuedNotice(null);
    setPhase('active');
  }, [activePool, kanjiList, mode, questionCount]);

  const currentQuestion = questions[cursor] ?? null;
  const isAnswered = selectedOptionId !== null;

  const handleSelectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion || selectedOptionId !== null) return;
      setSelectedOptionId(optionId);
      if (optionId === currentQuestion.correctOptionId) {
        playCorrectSound(soundEnabled);
        setCorrectCount((c) => c + 1);
      } else {
        playIncorrectSound(soundEnabled);
        setMissedIds((prev) =>
          prev.includes(currentQuestion.kanjiId)
            ? prev
            : [...prev, currentQuestion.kanjiId]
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
        setMissedIds((prev) =>
          prev.includes(currentQuestion.kanjiId)
            ? prev
            : [...prev, currentQuestion.kanjiId]
        );
      }
    },
    [currentQuestion, selectedOptionId]
  );

  const handleNext = useCallback(async () => {
    if (!currentQuestion || selectedOptionId === null) return;

    if (cursor + 1 >= questions.length) {
      playQuizCompleteSound(soundEnabled);
      await recordQuizCompletion(questions.length);
      setPhase('summary');
      return;
    }

    setCursor((c) => c + 1);
    setSelectedOptionId(null);
    setStrokeOutcome(null);
  }, [
    currentQuestion,
    selectedOptionId,
    cursor,
    questions.length,
    recordQuizCompletion,
    soundEnabled,
  ]);

  useEffect(() => {
    if (phase !== 'active' || !currentQuestion) return;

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
  }, [phase, currentQuestion, selectedOptionId, handleSelectOption, handleNext]);

  const missedEntries = useMemo(() => {
    const map = new Map<string, KanjiEntry>(kanjiList.map((k) => [k.id, k]));
    return missedIds
      .map((id) => map.get(id))
      .filter((entry): entry is KanjiEntry => Boolean(entry));
  }, [kanjiList, missedIds]);

  const missedNotInStudyListIds = useMemo(
    () =>
      missedEntries
        .filter((k) => !getKanjiRecord(progress, k.id).inStudyList)
        .map((k) => k.id),
    [missedEntries, progress]
  );

  const handleQueueMissed = async () => {
    if (missedNotInStudyListIds.length === 0) return;
    const count = missedNotInStudyListIds.length;
    await addManyToStudyList(missedNotInStudyListIds);
    setQueuedNotice(count);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header className="border-b border-[#E5E1D8] dark:border-[#2C2A25] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold tracking-tight">
            Kanji Quiz
          </h1>
          <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            Recognition, context word &amp; stroke recall drills — logs daily activity without altering SRS card intervals.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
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
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors"
          >
            {soundEnabled ? (
              <Volume2
                className="w-3.5 h-3.5 text-[#2E7D5B] dark:text-[#57B389]"
                aria-hidden="true"
              />
            ) : (
              <VolumeX
                className="w-3.5 h-3.5 text-[#5E5A52] dark:text-[#A39E93]"
                aria-hidden="true"
              />
            )}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>

          {phase !== 'setup' && (
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Change Setup</span>
            </button>
          )}
        </div>
      </header>

      {phase === 'setup' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-[#C83E3B]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">
                1. Choose Quiz Format
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MODE_OPTIONS.map((item) => {
                const selected = mode === item.mode;
                return (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => setMode(item.mode)}
                    aria-pressed={selected}
                    className={`p-4 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'border-[#C83E3B] bg-[#C83E3B]/5 dark:bg-[#C83E3B]/15'
                        : 'border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] hover:border-[#2B4C7E]'
                    }`}
                  >
                    <div className="text-sm font-semibold">{item.title}</div>
                    <p className="mt-1 text-xs text-[#5E5A52] dark:text-[#A39E93]">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold">2. Kanji Pool</h2>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { value: 'all', label: `All (${poolCounts.all})` },
                    {
                      value: 'needs-study',
                      label: `Needs Study (${poolCounts.needsStudy})`,
                    },
                    {
                      value: 'study-list',
                      label: `Study List (${poolCounts.studyList})`,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setPoolFilter(item.value)}
                    aria-pressed={poolFilter === item.value}
                    className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      poolFilter === item.value
                        ? 'border-[#2B4C7E] bg-[#2B4C7E] text-white'
                        : 'border-[#D8D2C5] dark:border-[#2C2A25] hover:bg-[#FAF8F4] dark:hover:bg-[#22201D]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {activePool.length === 0 && (
                <p className="text-xs text-[#C83E3B] dark:text-[#F06B68]">
                  No kanji in this pool yet — switch to All or queue kanji first.
                </p>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold">3. Questions</h2>
              <div className="flex flex-wrap gap-2">
                {QUESTION_COUNTS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setQuestionCount(count)}
                    aria-pressed={questionCount === count}
                    className={`h-9 px-4 rounded-lg border font-mono text-xs font-medium tabular-nums transition-colors ${
                      questionCount === count
                        ? 'border-[#C83E3B] bg-[#C83E3B] text-white'
                        : 'border-[#D8D2C5] dark:border-[#2C2A25] hover:bg-[#FAF8F4] dark:hover:bg-[#22201D]'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={activePool.length === 0}
              onClick={startQuiz}
              className="inline-flex items-center justify-center gap-2 h-11 px-7 rounded-lg bg-[#C83E3B] text-sm font-medium text-white hover:bg-[#AE322F] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Start Quiz</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'active' && currentQuestion && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-[#5E5A52] dark:text-[#A39E93]">
            <span className="font-mono tabular-nums">
              Question {cursor + 1} of {questions.length} ·{' '}
              <span className="font-sans font-medium text-[#1C1B19] dark:text-[#F3EFE6]">
                {currentQuestion.typeLabel}
              </span>
            </span>
            <span className="font-mono tabular-nums">
              Score: {correctCount} / {cursor + (isAnswered ? 1 : 0)}
            </span>
          </div>

          <div className="h-1.5 w-full bg-[#E5E1D8] dark:bg-[#2C2A25] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#C83E3B] transition-all duration-200"
              style={{ width: `${((cursor + 1) / questions.length) * 100}%` }}
            />
          </div>

          <div className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 sm:p-8">
            <QuizQuestionCard
              question={currentQuestion}
              questionKey={currentQuestion.id}
              selectedOptionId={selectedOptionId}
              strokeOutcome={strokeOutcome}
              isLastQuestion={cursor + 1 >= questions.length}
              finishLabel="View Results"
              onSelectOption={handleSelectOption}
              onStrokeComplete={handleStrokeComplete}
              onNext={() => {
                void handleNext();
              }}
            />
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-8 text-center space-y-5">
            <Award
              className="w-10 h-10 text-[#2E7D5B] dark:text-[#57B389] mx-auto"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold">Quiz Complete</h2>
              <div className="font-mono text-4xl font-semibold tabular-nums">
                {questions.length > 0
                  ? Math.round((correctCount / questions.length) * 100)
                  : 0}
                %
              </div>
              <p className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
                You answered{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {correctCount} / {questions.length}
                </span>{' '}
                questions cleanly.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startQuiz}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#C83E3B] text-sm font-medium text-white hover:bg-[#AE322F] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retake Quiz</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="h-11 px-5 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-sm font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors whitespace-nowrap shrink-0"
              >
                Change Mode
              </button>
              <Link
                to="/"
                className="inline-flex items-center justify-center h-11 px-5 rounded-lg text-sm font-medium text-[#2B4C7E] dark:text-[#6D94CE] hover:underline"
              >
                Back to Home
              </Link>
            </div>
          </section>

          {missedEntries.length > 0 && (
            <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold">
                    Needs Practice ({missedEntries.length})
                  </h3>
                  <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                    Inspect stroke order or add missed kanji to your study list.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={missedNotInStudyListIds.length === 0}
                  onClick={() => {
                    void handleQueueMissed();
                  }}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#2B4C7E] text-xs font-medium text-white hover:bg-[#223E68] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {missedNotInStudyListIds.length > 0
                      ? `Add ${missedNotInStudyListIds.length} to Study List`
                      : 'All in Study List'}
                  </span>
                </button>
              </div>

              {queuedNotice !== null && (
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#2E7D5B] dark:text-[#57B389]">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Added {queuedNotice} kanji to your study list.</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {missedEntries.map((kanji) => {
                  const rec = getKanjiRecord(progress, kanji.id);
                  return (
                    <Link
                      key={kanji.id}
                      to={`/kanji/${kanji.id}`}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] hover:border-[#2B4C7E] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-display text-3xl font-bold shrink-0">
                          {kanji.character}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {kanji.meanings.join(' / ')}
                          </div>
                          <div className="text-xs text-[#5E5A52] dark:text-[#A39E93] truncate">
                            {[kanji.kunyomi[0], kanji.onyomi[0]]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </div>
                        </div>
                      </div>
                      <StatusIndicator status={rec.status} />
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
