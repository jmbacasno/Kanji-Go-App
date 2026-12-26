import type {
  QuizHistoryRecord,
  QuizQuestionType,
  QuizSource,
} from '@/domain/entities/quiz';

export interface QuizTypeAccuracyItem {
  type: QuizQuestionType;
  total: number;
  correct: number;
  accuracyPct: number;
}

export interface QuizKanjiWeaknessItem {
  character: string;
  attempts: number;
  correct: number;
  misses: number;
  accuracyPct: number;
}

export interface QuizSessionHistoryItem {
  sessionId: string;
  quizSource: QuizSource;
  completedAt: number;
  totalCount: number;
  correctCount: number;
  accuracyPct: number;
  characters: string[];
  missedCharacters: string[];
  quizTypes: QuizQuestionType[];
}

export interface QuizHistorySummary {
  totalAnswered: number;
  totalCorrect: number;
  accuracyPct: number;
  sessionCount: number;
  sessions: QuizSessionHistoryItem[];
  byType: QuizTypeAccuracyItem[];
  weakestKanji: QuizKanjiWeaknessItem[];
}

export interface KanjiQuizHistorySummary {
  totalAnswered: number;
  totalCorrect: number;
  accuracyPct: number;
  lastAnsweredAt: number | null;
  byType: QuizTypeAccuracyItem[];
}

function toPct(correct: number, total: number): number {
  return total > 0 ? Math.round((correct / total) * 100) : 0;
}

function buildByType(
  records: readonly QuizHistoryRecord[]
): QuizTypeAccuracyItem[] {
  const map = new Map<QuizQuestionType, { total: number; correct: number }>();
  for (const r of records) {
    const entry = map.get(r.quizType) ?? { total: 0, correct: 0 };
    entry.total += 1;
    if (r.isCorrect) entry.correct += 1;
    map.set(r.quizType, entry);
  }

  return Array.from(map.entries())
    .map(([type, stats]) => ({
      type,
      total: stats.total,
      correct: stats.correct,
      accuracyPct: toPct(stats.correct, stats.total),
    }))
    .sort((a, b) => a.accuracyPct - b.accuracyPct || b.total - a.total);
}

export function summarizeQuizHistory(
  records: readonly QuizHistoryRecord[],
  weakestLimit: number = 8
): QuizHistorySummary {
  let totalCorrect = 0;
  const sessionMap = new Map<
    string,
    {
      quizSource: QuizSource;
      completedAt: number;
      totalCount: number;
      correctCount: number;
      characters: Set<string>;
      missedCharacters: Set<string>;
      quizTypes: Set<QuizQuestionType>;
    }
  >();
  const kanjiMap = new Map<string, { attempts: number; correct: number }>();

  for (const r of records) {
    if (r.isCorrect) totalCorrect += 1;

    const session = sessionMap.get(r.sessionId) ?? {
      quizSource: r.quizSource,
      completedAt: r.answeredAt,
      totalCount: 0,
      correctCount: 0,
      characters: new Set<string>(),
      missedCharacters: new Set<string>(),
      quizTypes: new Set<QuizQuestionType>(),
    };
    session.totalCount += 1;
    if (r.isCorrect) {
      session.correctCount += 1;
    } else {
      session.missedCharacters.add(r.character);
    }
    if (r.answeredAt > session.completedAt) {
      session.completedAt = r.answeredAt;
    }
    session.characters.add(r.character);
    session.quizTypes.add(r.quizType);
    sessionMap.set(r.sessionId, session);

    const kStats = kanjiMap.get(r.character) ?? { attempts: 0, correct: 0 };
    kStats.attempts += 1;
    if (r.isCorrect) kStats.correct += 1;
    kanjiMap.set(r.character, kStats);
  }

  const sessions: QuizSessionHistoryItem[] = Array.from(sessionMap.entries())
    .map(([sessionId, s]) => ({
      sessionId,
      quizSource: s.quizSource,
      completedAt: s.completedAt,
      totalCount: s.totalCount,
      correctCount: s.correctCount,
      accuracyPct: toPct(s.correctCount, s.totalCount),
      characters: Array.from(s.characters),
      missedCharacters: Array.from(s.missedCharacters),
      quizTypes: Array.from(s.quizTypes),
    }))
    .sort((a, b) => b.completedAt - a.completedAt);

  const weakestKanji: QuizKanjiWeaknessItem[] = Array.from(kanjiMap.entries())
    .map(([character, stats]) => ({
      character,
      attempts: stats.attempts,
      correct: stats.correct,
      misses: stats.attempts - stats.correct,
      accuracyPct: toPct(stats.correct, stats.attempts),
    }))
    .filter((item) => item.misses > 0)
    .sort(
      (a, b) =>
        a.accuracyPct - b.accuracyPct ||
        b.misses - a.misses ||
        b.attempts - a.attempts
    )
    .slice(0, weakestLimit);

  const totalAnswered = records.length;

  return {
    totalAnswered,
    totalCorrect,
    accuracyPct: toPct(totalCorrect, totalAnswered),
    sessionCount: sessions.length,
    sessions,
    byType: buildByType(records),
    weakestKanji,
  };
}

export function summarizeKanjiQuizHistory(
  records: readonly QuizHistoryRecord[]
): KanjiQuizHistorySummary {
  let totalCorrect = 0;
  let lastAnsweredAt: number | null = null;
  for (const r of records) {
    if (r.isCorrect) totalCorrect += 1;
    if (lastAnsweredAt === null || r.answeredAt > lastAnsweredAt) {
      lastAnsweredAt = r.answeredAt;
    }
  }
  const totalAnswered = records.length;

  return {
    totalAnswered,
    totalCorrect,
    accuracyPct: toPct(totalCorrect, totalAnswered),
    lastAnsweredAt,
    byType: buildByType(records),
  };
}
