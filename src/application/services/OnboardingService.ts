import type { GoalType, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { Settings } from '@/domain/entities/settings';
import type { UserRecord } from '@/domain/entities/user';
import type { UnitOfWork } from '@/domain/repositories/UnitOfWork';
import {
  createDefaultKanjiRecord,
  spreadReviewDays,
} from '@/domain/services/kanjiEngine';
import { createFsrsStateForManualStatus } from '@/domain/services/scheduler';
import { STUDY_GOAL_IDS, getKanjiForGoal } from '@/domain/services/studyGoals';

export interface OnboardingGoalOptions {
  goalCounts: Record<StudyGoalId, number>;
  kanjiByGoal: Record<StudyGoalId, KanjiEntry[]>;
}

export interface CompleteOnboardingInput {
  displayName: string;
  dateOfBirth: string | null;
  goalType: GoalType;
  dailyReviewTarget: number;
  knownCharacters: string[];
}

export class OnboardingService {
  constructor(private readonly uow: UnitOfWork) {}

  async getGoalOptions(): Promise<OnboardingGoalOptions> {
    const allKanji = await this.uow.kanji.getAll();
    const goalCounts = {} as Record<StudyGoalId, number>;
    const kanjiByGoal = {} as Record<StudyGoalId, KanjiEntry[]>;

    for (const goalId of STUDY_GOAL_IDS) {
      const entries = getKanjiForGoal(goalId, allKanji);
      kanjiByGoal[goalId] = entries;
      goalCounts[goalId] = entries.length;
    }

    return { goalCounts, kanjiByGoal };
  }

  async completeOnboarding(input: CompleteOnboardingInput): Promise<{
    updatedUser: UserRecord;
    updatedSettings: Settings;
    updatedRecords: KanjiProgressRecord[];
  }> {
    const [currentUser, currentSettings, currentProgress] = await Promise.all([
      this.uow.user.get(),
      this.uow.settings.get(),
      this.uow.progress.getAll(),
    ]);

    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();

    const updatedUser: UserRecord = {
      ...currentUser,
      displayName: input.displayName.trim(),
      dateOfBirth: input.dateOfBirth?.trim() ? input.dateOfBirth.trim() : null,
      onboardingCompletedAt: nowIso,
    };

    const updatedSettings: Settings = {
      ...currentSettings,
      goalType: input.goalType,
      dailyReviewTarget: input.dailyReviewTarget,
    };

    const totalMarked = input.knownCharacters.length;

    const updatedRecords: KanjiProgressRecord[] = input.knownCharacters.map(
      (character, idx) => {
        const prev =
          currentProgress[character] ?? createDefaultKanjiRecord(character);
        const spreadDays = spreadReviewDays(idx, totalMarked, 7, 35);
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
    );

    await Promise.all([
      this.uow.user.save(updatedUser),
      this.uow.settings.save(updatedSettings),
      updatedRecords.length > 0
        ? this.uow.progress.saveMany(updatedRecords)
        : Promise.resolve(),
    ]);

    return { updatedUser, updatedSettings, updatedRecords };
  }
}
