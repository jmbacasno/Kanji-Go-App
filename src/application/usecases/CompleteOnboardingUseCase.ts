import type { GoalType, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { UserSettingsRecord } from '@/domain/entities/settings';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import {
  createDefaultKanjiRecord,
  spreadReviewDays,
} from '@/domain/services/kanjiEngine';
import { createFsrsStateForManualStatus } from '@/domain/services/scheduler';
import { STUDY_GOAL_IDS, getKanjiForGoal } from '@/domain/services/studyGoals';

export interface OnboardingGoalCatalog {
  goalCounts: Record<StudyGoalId, number>;
  kanjiByGoal: Record<StudyGoalId, KanjiEntry[]>;
}

export class CompleteOnboardingUseCase {
  constructor(
    private readonly kanjiRepo: KanjiRepository,
    private readonly progressRepo: ProgressRepository,
    private readonly settingsRepo: SettingsRepository
  ) {}

  async getGoalCatalog(): Promise<OnboardingGoalCatalog> {
    const allKanji = await this.kanjiRepo.getAll();
    const goalCounts = {} as Record<StudyGoalId, number>;
    const kanjiByGoal = {} as Record<StudyGoalId, KanjiEntry[]>;

    for (const goalId of STUDY_GOAL_IDS) {
      const entries = getKanjiForGoal(goalId, allKanji);
      kanjiByGoal[goalId] = entries;
      goalCounts[goalId] = entries.length;
    }

    return { goalCounts, kanjiByGoal };
  }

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
