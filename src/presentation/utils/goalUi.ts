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
}

export const GOAL_LABELS: Record<GoalType, string> = {
  'jlpt-n5': 'JLPT N5',
  'jlpt-n4': 'JLPT N4',
  'jlpt-n3': 'JLPT N3',
  'jlpt-n2': 'JLPT N2',
  'jlpt-n1': 'JLPT N1',
  'all-jlpt': 'All JLPT Kanji',
};

export const STUDY_GOAL_UI_OPTIONS: readonly StudyGoalUiOption[] = [
  { id: 'jlpt-n5', label: GOAL_LABELS['jlpt-n5'], subtitle: 'Foundational everyday kanji' },
  { id: 'jlpt-n4', label: GOAL_LABELS['jlpt-n4'], subtitle: 'Elementary reading & daily life' },
  { id: 'jlpt-n3', label: GOAL_LABELS['jlpt-n3'], subtitle: 'Intermediate bridge kanji' },
  { id: 'jlpt-n2', label: GOAL_LABELS['jlpt-n2'], subtitle: 'News, essays & workplace' },
  { id: 'jlpt-n1', label: GOAL_LABELS['jlpt-n1'], subtitle: 'Advanced literary & formal' },
  { id: 'all-jlpt', label: GOAL_LABELS['all-jlpt'], subtitle: 'All levels from N5 to N1' },
];

export const SETTINGS_GOAL_CHOICES: readonly { id: GoalType; label: string }[] =
  STUDY_GOAL_UI_OPTIONS.map((g) => ({
    id: g.id,
    label: g.label,
  }));

const LEVEL_FILTER_LABELS: Record<LibraryLevelFilter, string> = {
  all: 'All levels',
  'jlpt-n5': GOAL_LABELS['jlpt-n5'],
  'jlpt-n4': GOAL_LABELS['jlpt-n4'],
  'jlpt-n3': GOAL_LABELS['jlpt-n3'],
  'jlpt-n2': GOAL_LABELS['jlpt-n2'],
  'jlpt-n1': GOAL_LABELS['jlpt-n1'],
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
    case 'all-jlpt':
      return 'All JLPT levels (N5–N1)';
    default:
      return 'Mastered in goal';
  }
}
