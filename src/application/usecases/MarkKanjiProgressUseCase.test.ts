import { describe, expect, it } from 'vitest';
import { MarkKanjiProgressUseCase } from '@/application/usecases/MarkKanjiProgressUseCase';
import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import {
  DEFAULT_USER_SETTINGS,
  type UserSettingsRecord,
} from '@/domain/entities/settings';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import { isReviewDue, toLocalDateKey } from '@/domain/services/reviewScheduler';

function createInMemoryUseCase(dailyTarget = 3) {
  let progressStore: Record<string, KanjiProgressRecord> = {};
  let activityStore: Record<string, ActivityLogRecord> = {};
  let settingsStore: UserSettingsRecord = {
    ...DEFAULT_USER_SETTINGS,
    dailyTarget,
  };

  const progressRepo: ProgressRepository = {
    async getAll() {
      return { ...progressStore };
    },
    async getByKanjiId(id) {
      return progressStore[id] ?? null;
    },
    async save(record) {
      progressStore[record.kanjiId] = record;
    },
    async saveMany(records) {
      for (const r of records) progressStore[r.kanjiId] = r;
    },
    async deleteMany(ids) {
      for (const id of ids) delete progressStore[id];
    },
    async clear() {
      progressStore = {};
    },
  };

  const activityRepo: ActivityRepository = {
    async getAll() {
      return { ...activityStore };
    },
    async getByDateKey(dateKey) {
      return activityStore[dateKey] ?? null;
    },
    async save(log) {
      activityStore[log.dateKey] = log;
    },
    async saveMany(records) {
      for (const r of records) activityStore[r.dateKey] = r;
    },
    async delete(dateKey) {
      delete activityStore[dateKey];
    },
    async clear() {
      activityStore = {};
    },
  };

  const settingsRepo: SettingsRepository = {
    async get() {
      return { ...settingsStore };
    },
    async save(settings) {
      settingsStore = { ...settings };
    },
    async clear() {
      settingsStore = { ...DEFAULT_USER_SETTINGS, dailyTarget };
    },
  };

  return {
    useCase: new MarkKanjiProgressUseCase(
      progressRepo,
      activityRepo,
      settingsRepo
    ),
    progressRepo,
  };
}

describe('MarkKanjiProgressUseCase.bulkMarkStatus', () => {
  it('makes all bulk-marked Learning kanji due today without day batching (Anki style)', async () => {
    const { useCase } = createInMemoryUseCase(3);
    const now = new Date();
    const todayKey = toLocalDateKey(now);

    const ids = ['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7'];
    const { updatedRecords, snapshot } = await useCase.bulkMarkStatus(
      ids,
      'learning'
    );

    expect(updatedRecords).toHaveLength(7);
    for (const record of updatedRecords) {
      expect(record.status).toBe('learning');
      expect(record.intervalDays).toBe(0);
      expect(record.fsrs).toBeUndefined();
      expect(toLocalDateKey(record.nextReviewAt!)).toBe(todayKey);
      expect(isReviewDue(record, now)).toBe(true);
    }

    // Undo restores original empty state
    expect(snapshot.every((s) => s.previous === null)).toBe(true);
  });

  it('marks a single new kanji as Learning due today with an unreviewed FSRS state (Anki style)', async () => {
    const { useCase } = createInMemoryUseCase(20);
    const now = new Date();
    const todayKey = toLocalDateKey(now);

    const { updatedRecord } = await useCase.markStatus('k1', 'learning');
    expect(updatedRecord.status).toBe('learning');
    expect(updatedRecord.intervalDays).toBe(0);
    expect(updatedRecord.fsrs).toBeUndefined();
    expect(toLocalDateKey(updatedRecord.nextReviewAt!)).toBe(todayKey);
    expect(isReviewDue(updatedRecord, now)).toBe(true);
  });
});
