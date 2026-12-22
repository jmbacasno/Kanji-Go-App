import type { GoalType } from '@/domain/entities/kanji';

export type ThemePreference = 'light' | 'dark';

export interface Settings {
  goalType: GoalType;
  dailyReviewTarget: number;
  theme: ThemePreference;
  soundEnabled: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  goalType: 'jlpt-n5',
  dailyReviewTarget: 20,
  theme: 'light',
  soundEnabled: true,
};
