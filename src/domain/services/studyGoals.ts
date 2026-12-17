import type { GoalType, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';

export interface StudyGoalDefinition {
  id: StudyGoalId;
  label: string;
  tab: 'jlpt' | 'grades' | 'both';
  isMoreLevel?: boolean;
  matches: (entry: KanjiEntry) => boolean;
}

export const STUDY_GOAL_DEFINITIONS: readonly StudyGoalDefinition[] = [
  {
    id: 'jlpt-n5',
    label: 'JLPT N5',
    tab: 'jlpt',
    matches: (k) => k.jlptLevel === 'N5',
  },
  {
    id: 'jlpt-n4',
    label: 'JLPT N4',
    tab: 'jlpt',
    matches: (k) => k.jlptLevel === 'N4',
  },
  {
    id: 'jlpt-n3',
    label: 'JLPT N3',
    tab: 'jlpt',
    matches: (k) => k.jlptLevel === 'N3',
  },
  {
    id: 'jlpt-n2',
    label: 'JLPT N2',
    tab: 'jlpt',
    isMoreLevel: true,
    matches: (k) => k.jlptLevel === 'N2',
  },
  {
    id: 'jlpt-n1',
    label: 'JLPT N1',
    tab: 'jlpt',
    isMoreLevel: true,
    matches: (k) => k.jlptLevel === 'N1',
  },
  {
    id: 'grade-1',
    label: 'Grade 1',
    tab: 'grades',
    matches: (k) => k.grade === 1,
  },
  {
    id: 'grade-2',
    label: 'Grade 2',
    tab: 'grades',
    matches: (k) => k.grade === 2,
  },
  {
    id: 'grade-3',
    label: 'Grade 3',
    tab: 'grades',
    matches: (k) => k.grade === 3,
  },
  {
    id: 'grade-4',
    label: 'Grade 4',
    tab: 'grades',
    matches: (k) => k.grade === 4,
  },
  {
    id: 'grade-5',
    label: 'Grade 5',
    tab: 'grades',
    matches: (k) => k.grade === 5,
  },
  {
    id: 'grade-6',
    label: 'Grade 6',
    tab: 'grades',
    matches: (k) => k.grade === 6,
  },
  {
    id: 'secondary',
    label: 'Secondary school',
    tab: 'grades',
    matches: (k) => k.grade > 6,
  },
  {
    id: 'all-joyo',
    label: 'All Jōyō',
    tab: 'both',
    matches: () => true,
  },
];

export const GOAL_LABELS: Record<GoalType, string> = {
  'jlpt-n5': 'JLPT N5',
  'jlpt-n4': 'JLPT N4',
  'jlpt-n3': 'JLPT N3',
  'jlpt-n2': 'JLPT N2',
  'jlpt-n1': 'JLPT N1',
  'grade-1': 'Grade 1',
  'grade-2': 'Grade 2',
  'grade-3': 'Grade 3',
  'grade-4': 'Grade 4',
  'grade-5': 'Grade 5',
  'grade-6': 'Grade 6',
  secondary: 'Secondary school',
  'all-joyo': 'All Jōyō',
  'daily-habit': 'Steady Daily Habit',
  'reading-fluency': 'Reading Fluency',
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
  const def = STUDY_GOAL_DEFINITIONS.find((g) => g.id === goalId);
  if (!def) return [...allKanji];
  return allKanji.filter(def.matches);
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
