import type { ActivityLogRecord } from '@/domain/entities/activity';
import type {
  KanjiProgressRecord,
  MasteryStatus,
  ProgressSnapshotEntry,
} from '@/domain/entities/progress';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import {
  computeManualStatusRecord,
  createDefaultKanjiRecord,
  spreadReviewDays,
} from '@/domain/services/kanjiEngine';
import { createFsrsStateForManualStatus } from '@/domain/services/scheduler';
import {
  addLocalCalendarDaysIso,
  toLocalDateKey,
} from '@/shared/utils/date';

export interface MarkKanjiStatusResult {
  updatedRecord: KanjiProgressRecord;
  updatedActivityLog?: ActivityLogRecord;
}

export class ProgressService {
  constructor(private readonly uow: UnitOfWork) {}

  async getAll(): Promise<Record<string, KanjiProgressRecord>> {
    return this.uow.progress.getAll();
  }

  async markStatus(
    character: string,
    status: MasteryStatus
  ): Promise<MarkKanjiStatusResult> {
    return this.uow.transaction(async () => {
      const existing =
        (await this.uow.progress.getByCharacter(character)) ??
        createDefaultKanjiRecord(character);
      const updatedRecord = computeManualStatusRecord(existing, status);
      const studiedNewKanji = existing.status === 'new' && status !== 'new';

      await this.uow.progress.save(updatedRecord);

      if (!studiedNewKanji) {
        return { updatedRecord };
      }

      const todayKey = toLocalDateKey();
      const prevLog = (await this.uow.activity.getByDateKey(todayKey)) ?? {
        dateKey: todayKey,
        reviewedCount: 0,
        learnedCount: 0,
      };
      const updatedActivityLog: ActivityLogRecord = {
        ...prevLog,
        learnedCount: prevLog.learnedCount + 1,
      };

      await this.uow.activity.save(updatedActivityLog);

      return {
        updatedRecord,
        updatedActivityLog,
      };
    });
  }

  async bulkMarkStatus(
    characters: string[],
    status: MasteryStatus
  ): Promise<{
    updatedRecords: KanjiProgressRecord[];
    snapshot: ProgressSnapshotEntry[];
  }> {
    if (characters.length === 0) {
      return { updatedRecords: [], snapshot: [] };
    }

    const currentProgress = await this.uow.progress.getAll();
    const snapshot: ProgressSnapshotEntry[] = characters.map((character) => {
      const existing = currentProgress[character];
      return {
        character,
        previous: existing
          ? {
              ...existing,
              fsrs: existing.fsrs ? { ...existing.fsrs } : undefined,
            }
          : null,
      };
    });

    const now = new Date();
    const nowIso = now.toISOString();
    const newlyMarkedIds = characters.filter(
      (character) => (currentProgress[character]?.status ?? 'new') !== status
    );
    const newlyMarkedIndex = new Map<string, number>();
    newlyMarkedIds.forEach((character, idx) =>
      newlyMarkedIndex.set(character, idx)
    );

    const updatedRecords: KanjiProgressRecord[] = characters.map((character) => {
      const prev =
        currentProgress[character] ?? createDefaultKanjiRecord(character);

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

      const spreadIdx = newlyMarkedIndex.get(character);
      if (spreadIdx !== undefined) {
        if (status === 'learning') {
          return {
            ...prev,
            status: 'learning',
            correctCount: 0,
            intervalDays: 0,
            nextReviewAt: prev.inStudyList
              ? addLocalCalendarDaysIso(now, 0)
              : null,
            lastReviewedAt: prev.inStudyList ? nowIso : prev.lastReviewedAt,
            fsrs: undefined,
          };
        }

        const spreadDays = spreadReviewDays(
          spreadIdx,
          newlyMarkedIds.length,
          7,
          35
        );
        const nextReviewAt = addLocalCalendarDaysIso(now, spreadDays);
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

    await this.uow.progress.saveMany(updatedRecords);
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
        toDelete.push(entry.character);
      }
    }

    await this.uow.transaction(async () => {
      await Promise.all([
        toSave.length > 0
          ? this.uow.progress.saveMany(toSave)
          : Promise.resolve(),
        toDelete.length > 0
          ? this.uow.progress.deleteMany(toDelete)
          : Promise.resolve(),
      ]);
    });
  }

  async toggleStudyList(character: string): Promise<KanjiProgressRecord> {
    const prev =
      (await this.uow.progress.getByCharacter(character)) ??
      createDefaultKanjiRecord(character);
    const nextInStudyList = !prev.inStudyList;
    const updated: KanjiProgressRecord = nextInStudyList
      ? computeManualStatusRecord(
          { ...prev, inStudyList: true },
          'learning',
          new Date()
        )
      : {
          ...prev,
          inStudyList: false,
        };
    await this.uow.progress.save(updated);
    return updated;
  }

  async addManyToStudyList(
    characters: string[]
  ): Promise<KanjiProgressRecord[]> {
    const { updatedRecords } = await this.bulkAddToStudyList(characters);
    return updatedRecords;
  }

  async bulkAddToStudyList(characters: string[]): Promise<{
    updatedRecords: KanjiProgressRecord[];
    snapshot: ProgressSnapshotEntry[];
  }> {
    if (characters.length === 0) {
      return { updatedRecords: [], snapshot: [] };
    }
    const now = new Date();
    const currentProgress = await this.uow.progress.getAll();
    const snapshot: ProgressSnapshotEntry[] = [];
    const updatedRecords: KanjiProgressRecord[] = [];

    for (const character of characters) {
      const prev = currentProgress[character];
      if (prev?.inStudyList) {
        continue;
      }
      snapshot.push({
        character,
        previous: prev
          ? {
              ...prev,
              fsrs: prev.fsrs ? { ...prev.fsrs } : undefined,
            }
          : null,
      });
      const base = prev ?? createDefaultKanjiRecord(character);
      updatedRecords.push(
        computeManualStatusRecord({ ...base, inStudyList: true }, 'learning', now)
      );
    }

    if (updatedRecords.length > 0) {
      await this.uow.progress.saveMany(updatedRecords);
    }
    return { updatedRecords, snapshot };
  }

  async markPracticed(
    character: string,
    now: Date = new Date()
  ): Promise<KanjiProgressRecord> {
    const prev =
      (await this.uow.progress.getByCharacter(character)) ??
      createDefaultKanjiRecord(character);
    const updated: KanjiProgressRecord = {
      ...prev,
      lastPracticedAt: now.toISOString(),
    };
    await this.uow.progress.save(updated);
    return updated;
  }
}
