import type { GoalType, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';

export const STUDY_GOAL_IDS: readonly StudyGoalId[] = [
  'jlpt-n5',
  'jlpt-n4',
  'jlpt-n3',
  'jlpt-n2',
  'jlpt-n1',
  'grade-1',
  'grade-2',
  'grade-3',
  'grade-4',
  'grade-5',
  'grade-6',
  'secondary',
  'all-joyo',
];

const STUDY_GOAL_MATCHERS: Record<StudyGoalId, (entry: KanjiEntry) => boolean> = {
  'jlpt-n5': (k) => k.jlptLevel === 'N5',
  'jlpt-n4': (k) => k.jlptLevel === 'N4',
  'jlpt-n3': (k) => k.jlptLevel === 'N3',
  'jlpt-n2': (k) => k.jlptLevel === 'N2',
  'jlpt-n1': (k) => k.jlptLevel === 'N1',
  'grade-1': (k) => k.grade === 1,
  'grade-2': (k) => k.grade === 2,
  'grade-3': (k) => k.grade === 3,
  'grade-4': (k) => k.grade === 4,
  'grade-5': (k) => k.grade === 5,
  'grade-6': (k) => k.grade === 6,
  secondary: (k) => k.grade > 6,
  'all-joyo': () => true,
};

const JLPT_CUMULATIVE_LEVELS: Partial<Record<GoalType, readonly string[]>> = {
  'jlpt-n5': ['N5'],
  'jlpt-n4': ['N5', 'N4'],
  'jlpt-n3': ['N5', 'N4', 'N3'],
  'jlpt-n2': ['N5', 'N4', 'N3', 'N2'],
  'jlpt-n1': ['N5', 'N4', 'N3', 'N2', 'N1'],
};

const GRADE_MAX_CUMULATIVE: Partial<Record<GoalType, number>> = {
  'grade-1': 1,
  'grade-2': 2,
  'grade-3': 3,
  'grade-4': 4,
  'grade-5': 5,
  'grade-6': 6,
};

export function getKanjiForGoal(
  goalId: StudyGoalId,
  allKanji: readonly KanjiEntry[]
): KanjiEntry[] {
  const matcher = STUDY_GOAL_MATCHERS[goalId];
  return matcher ? allKanji.filter(matcher) : [...allKanji];
}

/**
 * Returns the cumulative kanji deck up through the given goal
 * (e.g. JLPT N4 includes N5 + N4; Grade 3 includes Grades 1–3; Secondary includes all grades).
 */
export function getCumulativeKanjiForGoal(
  goalId: GoalType,
  allKanji: readonly KanjiEntry[]
): KanjiEntry[] {
  const jlptLevels = JLPT_CUMULATIVE_LEVELS[goalId];
  if (jlptLevels) {
    return allKanji.filter(
      (k) => k.jlptLevel !== undefined && jlptLevels.includes(k.jlptLevel)
    );
  }

  const maxGrade = GRADE_MAX_CUMULATIVE[goalId];
  if (maxGrade !== undefined) {
    return allKanji.filter((k) => k.grade >= 1 && k.grade <= maxGrade);
  }

  if (goalId === 'secondary') {
    return allKanji.filter((k) => k.grade >= 1);
  }

  return [...allKanji];
}
