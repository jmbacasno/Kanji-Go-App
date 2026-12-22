import type { GoalType, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';

export const STUDY_GOAL_IDS: readonly StudyGoalId[] = [
  'jlpt-n5',
  'jlpt-n4',
  'jlpt-n3',
  'jlpt-n2',
  'jlpt-n1',
  'all-jlpt',
];

const STUDY_GOAL_ID_SET = new Set<string>(STUDY_GOAL_IDS);

const STUDY_GOAL_MATCHERS: Record<StudyGoalId, (entry: KanjiEntry) => boolean> = {
  'jlpt-n5': (k) => k.level === 'N5',
  'jlpt-n4': (k) => k.level === 'N4',
  'jlpt-n3': (k) => k.level === 'N3',
  'jlpt-n2': (k) => k.level === 'N2',
  'jlpt-n1': (k) => k.level === 'N1',
  'all-jlpt': (k) => k.level !== undefined,
};

const JLPT_CUMULATIVE_LEVELS: Partial<Record<GoalType, readonly string[]>> = {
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
  return matcher ? allKanji.filter(matcher) : allKanji.filter((k) => k.level !== undefined);
}

/**
 * Returns the cumulative kanji deck up through the given JLPT goal
 * (e.g. JLPT N4 includes N5 + N4; All JLPT Kanji includes N5–N1).
 */
export function getCumulativeKanjiForGoal(
  goalId: GoalType,
  allKanji: readonly KanjiEntry[]
): KanjiEntry[] {
  const jlptLevels = JLPT_CUMULATIVE_LEVELS[goalId];
  if (jlptLevels) {
    return allKanji.filter(
      (k) => k.level !== undefined && jlptLevels.includes(k.level)
    );
  }

  return allKanji.filter((k) => k.level !== undefined);
}
