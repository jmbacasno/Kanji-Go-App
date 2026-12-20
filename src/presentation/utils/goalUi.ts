import type {
  GoalType,
  LibraryLevelFilter,
  LibraryLevelOption,
  StudyGoalId,
} from '@/domain/entities/kanji';

export interface StudyGoalUiOption {
  id: StudyGoalId;
  label: string;
  subtitle: string;
  tab: 'jlpt' | 'grades' | 'both';
  isMoreLevel?: boolean;
}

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

export const STUDY_GOAL_UI_OPTIONS: readonly StudyGoalUiOption[] = [
  { id: 'jlpt-n5', label: GOAL_LABELS['jlpt-n5'], subtitle: 'Foundational everyday kanji', tab: 'jlpt' },
  { id: 'jlpt-n4', label: GOAL_LABELS['jlpt-n4'], subtitle: 'Elementary reading & daily life', tab: 'jlpt' },
  { id: 'jlpt-n3', label: GOAL_LABELS['jlpt-n3'], subtitle: 'Intermediate bridge kanji', tab: 'jlpt' },
  { id: 'jlpt-n2', label: GOAL_LABELS['jlpt-n2'], subtitle: 'News, essays & workplace', tab: 'jlpt', isMoreLevel: true },
  { id: 'jlpt-n1', label: GOAL_LABELS['jlpt-n1'], subtitle: 'Advanced literary & formal', tab: 'jlpt', isMoreLevel: true },
  { id: 'grade-1', label: GOAL_LABELS['grade-1'], subtitle: 'First-year school basics', tab: 'grades' },
  { id: 'grade-2', label: GOAL_LABELS['grade-2'], subtitle: 'Core elementary vocabulary', tab: 'grades' },
  { id: 'grade-3', label: GOAL_LABELS['grade-3'], subtitle: 'Mid-elementary expansion', tab: 'grades' },
  { id: 'grade-4', label: GOAL_LABELS['grade-4'], subtitle: 'Upper-elementary concepts', tab: 'grades' },
  { id: 'grade-5', label: GOAL_LABELS['grade-5'], subtitle: 'Abstract & civic terms', tab: 'grades' },
  { id: 'grade-6', label: GOAL_LABELS['grade-6'], subtitle: 'Completing primary school', tab: 'grades' },
  { id: 'secondary', label: GOAL_LABELS.secondary, subtitle: 'Junior & senior high curriculum', tab: 'grades' },
  { id: 'all-joyo', label: GOAL_LABELS['all-joyo'], subtitle: 'Complete study deck', tab: 'both' },
];

export const SETTINGS_GOAL_CHOICES: readonly { id: GoalType; label: string }[] = [
  ...STUDY_GOAL_UI_OPTIONS.map((g) => ({
    id: g.id as GoalType,
    label: g.label,
  })),
  { id: 'daily-habit', label: GOAL_LABELS['daily-habit'] },
  { id: 'reading-fluency', label: GOAL_LABELS['reading-fluency'] },
];

const LEVEL_FILTER_LABELS: Record<LibraryLevelFilter, string> = {
  all: 'All levels',
  'jlpt-n5': GOAL_LABELS['jlpt-n5'],
  'jlpt-n4': GOAL_LABELS['jlpt-n4'],
  'jlpt-n3': GOAL_LABELS['jlpt-n3'],
  'jlpt-n2': GOAL_LABELS['jlpt-n2'],
  'jlpt-n1': GOAL_LABELS['jlpt-n1'],
  'grade-1': GOAL_LABELS['grade-1'],
  'grade-2': GOAL_LABELS['grade-2'],
  'grade-3': GOAL_LABELS['grade-3'],
  'grade-4': GOAL_LABELS['grade-4'],
  'grade-5': GOAL_LABELS['grade-5'],
  'grade-6': GOAL_LABELS['grade-6'],
  secondary: GOAL_LABELS.secondary,
};

export function getLevelFilterBaseLabel(value: LibraryLevelFilter): string {
  return LEVEL_FILTER_LABELS[value] ?? value;
}

export function formatLevelFilterOptionLabel(opt: LibraryLevelOption): string {
  const base = getLevelFilterBaseLabel(opt.value);
  return opt.isUserGoal ? `${base} (your goal)` : base;
}

export function getGoalScopeCaption(goalType: GoalType): string {
  switch (goalType) {
    case 'jlpt-n4':
      return 'Cumulative: N5–N4';
    case 'jlpt-n3':
      return 'Cumulative: N5–N3';
    case 'jlpt-n2':
      return 'Cumulative: N5–N2';
    case 'jlpt-n1':
      return 'Cumulative: N5–N1';
    case 'grade-2':
      return 'Cumulative: Grades 1–2';
    case 'grade-3':
      return 'Cumulative: Grades 1–3';
    case 'grade-4':
      return 'Cumulative: Grades 1–4';
    case 'grade-5':
      return 'Cumulative: Grades 1–5';
    case 'grade-6':
      return 'Cumulative: Grades 1–6';
    case 'secondary':
      return 'Cumulative: Grades 1–Secondary';
    default:
      return 'Mastered in goal';
  }
}
