import type { GoalType } from '@/domain/entities/kanji';

export type ThemePreference = 'light' | 'dark';

export interface UserRecord {
  displayName: string;
  onboardingCompletedAt: string | null;
  lastBackupExportAt: string | null;
  goalType: GoalType;
  dailyReviewTarget: number;
  theme: ThemePreference;
  soundEnabled: boolean;
}

export const DEFAULT_USER: UserRecord = {
  displayName: '',
  onboardingCompletedAt: null,
  lastBackupExportAt: null,
  goalType: 'jlpt-n5',
  dailyReviewTarget: 20,
  theme: 'light',
  soundEnabled: true,
};
