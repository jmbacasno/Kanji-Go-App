import {
  addLocalDaysIso,
  isReviewDue,
  scheduleFlashcardReview,
  toLocalDateKey,
} from '@/services/reviewScheduler';
import type {
  ActivityLogRecord,
  BoardSummary,
  KanjiBackupPayload,
  KanjiEntry,
  KanjiProgressRecord,
  MasteryStatus,
  UserSettingsRecord,
} from '@/types/kanji';

export function getLocalDateKey(date: Date = new Date()): string {
  return toLocalDateKey(date);
}

export function createDefaultKanjiRecord(kanjiId: string): KanjiProgressRecord {
  return {
    kanjiId,
    status: 'new',
    correctCount: 0,
    attemptCount: 0,
    intervalDays: 0,
    nextReviewAt: null,
    lastReviewedAt: null,
    inStudyList: false,
  };
}

export function getKanjiRecord(
  progress: Record<string, KanjiProgressRecord>,
  kanjiId: string
): KanjiProgressRecord {
  return progress[kanjiId] ?? createDefaultKanjiRecord(kanjiId);
}

export function isKanjiDue(
  record: KanjiProgressRecord,
  now: Date = new Date()
): boolean {
  return isReviewDue(record, now);
}

export function computeBoardSummary(
  kanjiList: KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  now: Date = new Date()
): BoardSummary {
  let statusNew = 0;
  let learning = 0;
  let mastered = 0;
  let dueCount = 0;
  let studyListCount = 0;

  for (const item of kanjiList) {
    const rec = getKanjiRecord(progress, item.id);
    if (rec.status === 'mastered') mastered += 1;
    else if (rec.status === 'learning') learning += 1;
    else statusNew += 1;

    if (isKanjiDue(rec, now)) dueCount += 1;
    if (rec.inStudyList) studyListCount += 1;
  }

  const total = kanjiList.length;
  const masteryRate = total > 0 ? Math.round((mastered / total) * 100) : 0;

  return {
    total,
    statusNew,
    learning,
    mastered,
    dueCount,
    studyListCount,
    masteryRate,
  };
}

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function computeNextStreak(
  streakDays: number,
  lastStudyDate: string | null,
  todayKey: string = getLocalDateKey()
): { streakDays: number; lastStudyDate: string } {
  if (lastStudyDate === todayKey) {
    return {
      streakDays: Math.max(1, streakDays),
      lastStudyDate: todayKey,
    };
  }
  const yesterdayKey = getPreviousDateKey(todayKey);
  return {
    streakDays: lastStudyDate === yesterdayKey ? streakDays + 1 : 1,
    lastStudyDate: todayKey,
  };
}

export function spreadReviewDays(
  index: number,
  total: number,
  minDays: number,
  maxDays: number
): number {
  if (total <= 1) {
    return Math.round((minDays + maxDays) / 2);
  }
  return Math.round(minDays + (index / (total - 1)) * (maxDays - minDays));
}

export function computeManualStatusRecord(
  prev: KanjiProgressRecord,
  status: MasteryStatus,
  now: Date = new Date()
): KanjiProgressRecord {
  const nowIso = now.toISOString();
  const nextReview =
    status === 'new'
      ? null
      : status === 'learning'
        ? addLocalDaysIso(now, 1)
        : addLocalDaysIso(now, 14);

  return {
    ...prev,
    status,
    correctCount: status === 'new' ? 0 : prev.correctCount,
    intervalDays:
      status === 'mastered'
        ? Math.max(7, prev.intervalDays)
        : status === 'learning'
          ? 1
          : 0,
    nextReviewAt: nextReview,
    lastReviewedAt: status === 'new' ? null : nowIso,
  };
}

export function scheduleNextReview(
  prev: KanjiProgressRecord,
  outcome: 'forgot' | 'got-it',
  now: Date = new Date(),
  isRetry: boolean = false
): KanjiProgressRecord {
  return scheduleFlashcardReview(prev, outcome, { now, isRetry });
}

export function extractUniqueKanjiChars(inputText: string): string[] {
  const matches = inputText.match(/[\u4E00-\u9FAF\u3400-\u4DBF]/g) ?? [];
  return Array.from(new Set(matches));
}

export function validateBackupPayload(raw: string): {
  valid: true;
  payload: KanjiBackupPayload;
} | {
  valid: false;
  error: string;
} {
  try {
    const parsed = JSON.parse(raw) as Partial<KanjiBackupPayload>;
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
        typeof item.kanjiId !== 'string' ||
        !validStatuses.has(item.status)
      ) {
        return { valid: false, error: 'Invalid kanji progress entry detected.' };
      }
    }

    return {
      valid: true,
      payload: parsed as KanjiBackupPayload,
    };
  } catch {
    return { valid: false, error: 'Invalid JSON syntax.' };
  }
}

export function buildBackupPayload(
  settings: UserSettingsRecord,
  progress: Record<string, KanjiProgressRecord>,
  activityLogs: Record<string, ActivityLogRecord>
): KanjiBackupPayload {
  const nowIso = new Date().toISOString();
  return {
    version: 1,
    exportedAt: nowIso,
    settings: {
      onboardingCompleted: settings.onboardingCompleted,
      goalType: settings.goalType,
      dailyTarget: settings.dailyTarget,
      theme: settings.theme,
      streakDays: settings.streakDays,
      lastStudyDate: settings.lastStudyDate,
      soundEnabled: settings.soundEnabled ?? true,
      lastBackupExportAt: nowIso,
      dailyKanjiPick: settings.dailyKanjiPick ?? null,
      dailyReviewTracker: settings.dailyReviewTracker ?? null,
    },
    progress: Object.values(progress),
    activityLogs: Object.values(activityLogs),
  };
}
