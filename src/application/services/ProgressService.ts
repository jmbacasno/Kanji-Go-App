import type {
  KanjiProgress,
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
import { addLocalCalendarDaysIso } from '@/shared/utils/date';

export interface MarkKanjiStatusResult {
  updatedRecord: KanjiProgress;
}

export class ProgressService {
  constructor(private readonly uow: UnitOfWork) {}

  async getAll(): Promise<Record<string, KanjiProgress>> {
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

      await this.uow.progress.save(updatedRecord);

      return { updatedRecord };
    });
  }

  async bulkMarkStatus(
    characters: string[],
    status: MasteryStatus
  ): Promise<{
    updatedRecords: KanjiProgress[];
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
              fsrsCard: existing.fsrsCard ? { ...existing.fsrsCard } : undefined,
            }
          : null,
      };
    });

    const now = new Date();
    const newlyMarkedIds = characters.filter(
      (character) => (currentProgress[character]?.masteryStatus ?? 'new') !== status
    );
    const newlyMarkedIndex = new Map<string, number>();
    newlyMarkedIds.forEach((character, idx) =>
      newlyMarkedIndex.set(character, idx)
    );

    const updatedRecords: KanjiProgress[] = characters.map((character) => {
      const prev =
        currentProgress[character] ?? createDefaultKanjiRecord(character);

      if (status === 'new') {
        return {
          ...prev,
          masteryStatus: 'new',
          fsrsCard: undefined,
        };
      }

      const spreadIdx = newlyMarkedIndex.get(character);
      if (spreadIdx !== undefined) {
        if (status === 'learning') {
          return {
            ...prev,
            masteryStatus: 'learning',
            fsrsCard: undefined,
          };
        }

        const spreadDays = spreadReviewDays(
          spreadIdx,
          newlyMarkedIds.length,
          7,
          35
        );
        const nextReviewDue = addLocalCalendarDaysIso(now, spreadDays);
        return {
          ...prev,
          masteryStatus: 'mastered',
          fsrsCard: createFsrsStateForManualStatus(
            'mastered',
            spreadDays,
            now,
            nextReviewDue
          ),
        };
      }

      return {
        ...prev,
        masteryStatus: status,
        fsrsCard:
          prev.fsrsCard ?? createFsrsStateForManualStatus(status, 14, now),
      };
    });

    await this.uow.progress.saveMany(updatedRecords);
    return { updatedRecords, snapshot };
  }

  async restoreSnapshot(snapshot: ProgressSnapshotEntry[]): Promise<void> {
    if (snapshot.length === 0) return;

    const toSave: KanjiProgress[] = [];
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

  async toggleStudyList(character: string): Promise<KanjiProgress> {
    const prev =
      (await this.uow.progress.getByCharacter(character)) ??
      createDefaultKanjiRecord(character);
    const nextInStudyList = !prev.isInStudyList;
    const updated: KanjiProgress = nextInStudyList
      ? computeManualStatusRecord(
          { ...prev, isInStudyList: true },
          'learning',
          new Date()
        )
      : {
          ...prev,
          isInStudyList: false,
        };
    await this.uow.progress.save(updated);
    return updated;
  }

  async addManyToStudyList(characters: string[]): Promise<KanjiProgress[]> {
    const { updatedRecords } = await this.bulkAddToStudyList(characters);
    return updatedRecords;
  }

  async bulkAddToStudyList(characters: string[]): Promise<{
    updatedRecords: KanjiProgress[];
    snapshot: ProgressSnapshotEntry[];
  }> {
    if (characters.length === 0) {
      return { updatedRecords: [], snapshot: [] };
    }
    const now = new Date();
    const currentProgress = await this.uow.progress.getAll();
    const snapshot: ProgressSnapshotEntry[] = [];
    const updatedRecords: KanjiProgress[] = [];

    for (const character of characters) {
      const prev = currentProgress[character];
      if (prev?.isInStudyList) {
        continue;
      }
      snapshot.push({
        character,
        previous: prev
          ? {
              ...prev,
              fsrsCard: prev.fsrsCard ? { ...prev.fsrsCard } : undefined,
            }
          : null,
      });
      const base = prev ?? createDefaultKanjiRecord(character);
      updatedRecords.push(
        computeManualStatusRecord({ ...base, isInStudyList: true }, 'learning', now)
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
  ): Promise<KanjiProgress> {
    const prev =
      (await this.uow.progress.getByCharacter(character)) ??
      createDefaultKanjiRecord(character);
    const updated: KanjiProgress = {
      ...prev,
      lastPracticedAt: now.toISOString(),
    };
    await this.uow.progress.save(updated);
    return updated;
  }
}
