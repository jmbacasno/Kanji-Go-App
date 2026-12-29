import type { GoalType, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';

export const STUDY_GOAL_IDS: readonly StudyGoalId[] = [
  'jlpt-n5',
  'jlpt-n4',
  'jlpt-n3',
  'jlpt-n2',
  'jlpt-n1',
];

const STUDY_GOAL_ID_SET = new Set<string>(STUDY_GOAL_IDS);

const STUDY_GOAL_MATCHERS: Record<StudyGoalId, (entry: KanjiEntry) => boolean> = {
  'jlpt-n5': (k) => k.jlptLevel === 'N5',
  'jlpt-n4': (k) => k.jlptLevel === 'N4',
  'jlpt-n3': (k) => k.jlptLevel === 'N3',
  'jlpt-n2': (k) => k.jlptLevel === 'N2',
  'jlpt-n1': (k) => k.jlptLevel === 'N1',
};

const JLPT_CUMULATIVE_LEVELS: Record<GoalType, readonly string[]> = {
  'jlpt-n5': ['N5'],
  'jlpt-n4': ['N5', 'N4'],
  'jlpt-n3': ['N5', 'N4', 'N3'],
  'jlpt-n2': ['N5', 'N4', 'N3', 'N2'],
  'jlpt-n1': ['N5', 'N4', 'N3', 'N2', 'N1'],
};

/**
 * Returns a supported JLPT goal ID, falling back to 'jlpt-n5' for invalid values.
 */
export function normalizeGoalType(raw: unknown): GoalType {
  if (typeof raw === 'string' && STUDY_GOAL_ID_SET.has(raw)) {
    return raw as GoalType;
  }
  return 'jlpt-n5';
}

export function getKanjiForGoal(
  goalId: StudyGoalId,
  allKanji: readonly KanjiEntry[]
): KanjiEntry[] {
  const matcher = STUDY_GOAL_MATCHERS[goalId];
  return matcher ? allKanji.filter(matcher) : allKanji.filter((k) => k.jlptLevel !== undefined);
}

/**
 * Returns the cumulative kanji deck up through the given JLPT goal
 * (e.g. JLPT N4 includes N5 + N4; JLPT N1 includes N5–N1).
 */
export function getCumulativeKanjiForGoal(
  goalId: GoalType,
  allKanji: readonly KanjiEntry[]
): KanjiEntry[] {
  const jlptLevels = JLPT_CUMULATIVE_LEVELS[goalId];
  return allKanji.filter(
    (k) => k.jlptLevel !== undefined && jlptLevels.includes(k.jlptLevel)
  );
}
