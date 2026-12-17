import type { GoalType } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { UserSettingsRecord } from '@/domain/entities/settings';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import {
  createDefaultKanjiRecord,
  spreadReviewDays,
} from '@/domain/services/kanjiEngine';
import { createFsrsStateForManualStatus } from '@/domain/services/scheduler';

export class CompleteOnboardingUseCase {
  constructor(
    private readonly progressRepo: ProgressRepository,
    private readonly settingsRepo: SettingsRepository
  ) {}

  async execute(
    goalType: GoalType,
    dailyTarget: number,
    knownKanjiIds: string[]
  ): Promise<{
    updatedSettings: UserSettingsRecord;
    updatedRecords: KanjiProgressRecord[];
  }> {
    const [currentSettings, currentProgress] = await Promise.all([
      this.settingsRepo.get(),
      this.progressRepo.getAll(),
    ]);

    const updatedSettings: UserSettingsRecord = {
      ...currentSettings,
      onboardingCompleted: true,
      goalType,
      dailyTarget,
    };

    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const totalMarked = knownKanjiIds.length;

    const updatedRecords: KanjiProgressRecord[] = knownKanjiIds.map((id, idx) => {
      const prev = currentProgress[id] ?? createDefaultKanjiRecord(id);
      const spreadDays = spreadReviewDays(idx, totalMarked, 7, 35);
      const nextReviewAt = new Date(nowMs + spreadDays * 86400000).toISOString();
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
    });

    await Promise.all([
      this.settingsRepo.save(updatedSettings),
      updatedRecords.length > 0
        ? this.progressRepo.saveMany(updatedRecords)
        : Promise.resolve(),
    ]);

    return { updatedSettings, updatedRecords };
  }
}
