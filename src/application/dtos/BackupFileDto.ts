import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { Settings } from '@/domain/entities/settings';
import type { UserRecord } from '@/domain/entities/user';

export interface KanjiBackupDto {
  version: number;
  exportedAt: string;
  user?: Partial<UserRecord>;
  settings: Partial<Settings>;
  progress: KanjiProgressRecord[];
  activityLogs: ActivityLogRecord[];
}

export function createBackupDto(
  user: UserRecord,
  settings: Settings,
  progress: Record<string, KanjiProgressRecord>,
  activityLogs: Record<string, ActivityLogRecord>,
  exportedAt: string = new Date().toISOString()
): KanjiBackupDto {
  return {
    version: 3,
    exportedAt,
    user: {
      displayName: user.displayName,
      dateOfBirth: user.dateOfBirth,
      onboardingCompletedAt: user.onboardingCompletedAt,
      lastBackupExportAt: exportedAt,
    },
    settings: {
      goalType: settings.goalType,
      dailyReviewTarget: settings.dailyReviewTarget,
      theme: settings.theme,
      soundEnabled: settings.soundEnabled,
    },
    progress: Object.values(progress),
    activityLogs: Object.values(activityLogs),
  };
}

export function validateBackupDto(raw: string):
  | { valid: true; payload: KanjiBackupDto }
  | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<KanjiBackupDto>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Backup file must contain a JSON object.' };
    }
    if (typeof parsed.version !== 'number') {
      return { valid: false, error: 'Missing numeric backup version.' };
    }
    if (!parsed.settings || typeof parsed.settings !== 'object') {
      return { valid: false, error: 'Missing settings object in backup.' };
    }
    if (!Array.isArray(parsed.progress)) {
      return { valid: false, error: 'Backup progress must be an array.' };
    }
    if (!Array.isArray(parsed.activityLogs)) {
      return { valid: false, error: 'Backup activityLogs must be an array.' };
    }

    const validStatuses = new Set(['new', 'learning', 'mastered']);
    for (const item of parsed.progress) {
      if (
        !item ||
        typeof item.character !== 'string' ||
        !validStatuses.has(item.status)
      ) {
        return { valid: false, error: 'Invalid kanji progress entry detected.' };
      }
    }

    return {
      valid: true,
      payload: parsed as KanjiBackupDto,
    };
  } catch {
    return { valid: false, error: 'Invalid JSON syntax.' };
  }
}
