import type { ActivityLogRecord } from '@/domain/entities/activity';
import type {
  KanjiProgressRecord,
  MasteryStatus,
  ProgressSnapshotEntry,
} from '@/domain/entities/progress';
import type { UserSettingsRecord } from '@/domain/entities/settings';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import { computeStreakStats } from '@/domain/services/homeStats';
import {
  computeManualStatusRecord,
  createDefaultKanjiRecord,
  getLocalDateKey,
  spreadReviewDays,
} from '@/domain/services/kanjiEngine';
import { addLocalDaysIso } from '@/domain/services/reviewScheduler';
import { createFsrsStateForManualStatus } from '@/domain/services/scheduler';

export interface MarkKanjiStatusResult {
  updatedRecord: KanjiProgressRecord;
  updatedActivityLog?: ActivityLogRecord;
  updatedSettings?: UserSettingsRecord;
}

export class MarkKanjiProgressUseCase {
  constructor(
    private readonly progressRepo: ProgressRepository,
    private readonly activityRepo: ActivityRepository,
    private readonly settingsRepo: SettingsRepository
  ) {}

  async markStatus(
    kanjiId: string,
    status: MasteryStatus
  ): Promise<MarkKanjiStatusResult> {
    const existing =
      (await this.progressRepo.getByKanjiId(kanjiId)) ??
      createDefaultKanjiRecord(kanjiId);
    const updatedRecord = computeManualStatusRecord(existing, status);
    const studiedNewKanji = existing.status === 'new' && status !== 'new';

    await this.progressRepo.save(updatedRecord);

    if (!studiedNewKanji) {
      return { updatedRecord };
    }

    const todayKey = getLocalDateKey();
    const [allLogs, currentSettings] = await Promise.all([
      this.activityRepo.getAll(),
      this.settingsRepo.get(),
    ]);

    const prevLog = allLogs[todayKey] ?? {
      dateKey: todayKey,
      reviewedCount: 0,
      learnedCount: 0,
    };
    const updatedActivityLog: ActivityLogRecord = {
      ...prevLog,
      learnedCount: prevLog.learnedCount + 1,
    };
    const nextLogs = {
      ...allLogs,
      [todayKey]: updatedActivityLog,
    };
    const streakStats = computeStreakStats(nextLogs, todayKey);
    const updatedSettings: UserSettingsRecord = {
      ...currentSettings,
      streakDays: Math.max(currentSettings.streakDays, streakStats.streakDays),
      lastStudyDate: todayKey,
    };

    await Promise.all([
      this.activityRepo.save(updatedActivityLog),
      this.settingsRepo.save(updatedSettings),
    ]);

    return {
      updatedRecord,
      updatedActivityLog,
      updatedSettings,
    };
  }

  async bulkMarkStatus(
    kanjiIds: string[],
    status: MasteryStatus
  ): Promise<{
    updatedRecords: KanjiProgressRecord[];
    snapshot: ProgressSnapshotEntry[];
  }> {
    if (kanjiIds.length === 0) {
      return { updatedRecords: [], snapshot: [] };
    }

    const currentProgress = await this.progressRepo.getAll();
    const snapshot: ProgressSnapshotEntry[] = kanjiIds.map((id) => {
      const existing = currentProgress[id];
      return {
        kanjiId: id,
        previous: existing
          ? {
              ...existing,
              fsrs: existing.fsrs ? { ...existing.fsrs } : undefined,
            }
          : null,
      };
    });

    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const newlyMarkedIds = kanjiIds.filter(
      (id) => (currentProgress[id]?.status ?? 'new') !== status
    );
    const newlyMarkedIndex = new Map<string, number>();
    newlyMarkedIds.forEach((id, idx) => newlyMarkedIndex.set(id, idx));

    const updatedRecords: KanjiProgressRecord[] = kanjiIds.map((id) => {
      const prev = currentProgress[id] ?? createDefaultKanjiRecord(id);

      if (status === 'new') {
        return {
          ...prev,
          status: 'new',
          correctCount: 0,
          intervalDays: 0,
          nextReviewAt: null,
          lastReviewedAt: null,
          fsrs: undefined,
        };
      }

      const spreadIdx = newlyMarkedIndex.get(id);
      if (spreadIdx !== undefined) {
        if (status === 'learning') {
          return {
            ...prev,
            status: 'learning',
            correctCount: 0,
            intervalDays: 0,
            nextReviewAt: addLocalDaysIso(now, 0),
            lastReviewedAt: nowIso,
            fsrs: undefined,
          };
        }

        const spreadDays = spreadReviewDays(
          spreadIdx,
          newlyMarkedIds.length,
          7,
          35
        );
        const nextReviewAt = new Date(
          nowMs + spreadDays * 86400000
        ).toISOString();
        return {
          ...prev,
          status: 'mastered',
          intervalDays: spreadDays,
          nextReviewAt,
          lastReviewedAt: nowIso,
          fsrs: createFsrsStateForManualStatus(
            'mastered',
            spreadDays,
            now,
            nextReviewAt
          ),
        };
      }

      return {
        ...prev,
        status,
        lastReviewedAt: prev.lastReviewedAt ?? nowIso,
        fsrs:
          prev.fsrs ??
          createFsrsStateForManualStatus(
            status,
            Math.max(1, prev.intervalDays),
            now,
            prev.nextReviewAt
          ),
      };
    });

    await this.progressRepo.saveMany(updatedRecords);
    return { updatedRecords, snapshot };
  }

  async restoreSnapshot(snapshot: ProgressSnapshotEntry[]): Promise<void> {
    if (snapshot.length === 0) return;

    const toSave: KanjiProgressRecord[] = [];
    const toDelete: string[] = [];

    for (const entry of snapshot) {
      if (entry.previous) {
        toSave.push(entry.previous);
      } else {
        toDelete.push(entry.kanjiId);
      }
    }

    await Promise.all([
      toSave.length > 0 ? this.progressRepo.saveMany(toSave) : Promise.resolve(),
      toDelete.length > 0
        ? this.progressRepo.deleteMany(toDelete)
        : Promise.resolve(),
    ]);
  }

  async toggleStudyList(kanjiId: string): Promise<KanjiProgressRecord> {
    const prev =
      (await this.progressRepo.getByKanjiId(kanjiId)) ??
      createDefaultKanjiRecord(kanjiId);
    const updated: KanjiProgressRecord = {
      ...prev,
      inStudyList: !prev.inStudyList,
    };
    await this.progressRepo.save(updated);
    return updated;
  }

  async addManyToStudyList(kanjiIds: string[]): Promise<KanjiProgressRecord[]> {
    if (kanjiIds.length === 0) return [];
    const currentProgress = await this.progressRepo.getAll();
    const updatedRecords: KanjiProgressRecord[] = kanjiIds.map((id) => {
      const prev = currentProgress[id] ?? createDefaultKanjiRecord(id);
      return {
        ...prev,
        inStudyList: true,
      };
    });
    await this.progressRepo.saveMany(updatedRecords);
    return updatedRecords;
  }
}
