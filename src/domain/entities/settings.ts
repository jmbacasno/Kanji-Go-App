import type { GoalType } from '@/domain/entities/kanji';
import type { DailyReviewTracker } from '@/domain/entities/progress';

export type ThemePreference = 'light' | 'dark';

export interface DailyKanjiPick {
  dateKey: string;
  kanjiId: string;
}

export interface UserSettingsRecord {
  key: 'user_settings';
  onboardingCompleted: boolean;
  goalType: GoalType;
  dailyTarget: number;
  theme: ThemePreference;
  streakDays: number;
  lastStudyDate: string | null;
  soundEnabled?: boolean;
  lastBackupExportAt?: string | null;
  dailyKanjiPick?: DailyKanjiPick | null;
  dailyReviewTracker?: DailyReviewTracker | null;
}

export const DEFAULT_USER_SETTINGS: UserSettingsRecord = {
  key: 'user_settings',
  onboardingCompleted: false,
  goalType: 'jlpt-n5',
  dailyTarget: 20,
  theme: 'light',
  streakDays: 0,
  lastStudyDate: null,
  soundEnabled: true,
  lastBackupExportAt: null,
  dailyKanjiPick: null,
  dailyReviewTracker: null,
};
