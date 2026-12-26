import type { GoalType, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { UserRecord } from '@/domain/entities/user';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import {
  createDefaultKanjiRecord,
  spreadReviewDays,
} from '@/domain/services/kanjiEngine';
import { createFsrsStateForManualStatus } from '@/domain/services/scheduler';
import { STUDY_GOAL_IDS, getKanjiForGoal } from '@/domain/services/studyGoals';
import { addLocalCalendarDaysIso } from '@/shared/utils/date';

export interface OnboardingGoalOptions {
  goalCounts: Record<StudyGoalId, number>;
  kanjiByGoal: Record<StudyGoalId, KanjiEntry[]>;
}

export interface CompleteOnboardingInput {
  displayName: string;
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
    updatedRecords: KanjiProgressRecord[];
  }> {
    return this.uow.transaction(async () => {
      const [currentUser, currentProgress] = await Promise.all([
        this.uow.user.get(),
        this.uow.progress.getAll(),
      ]);

      const now = new Date();
      const nowIso = now.toISOString();

      const updatedUser: UserRecord = {
        ...currentUser,
        displayName: input.displayName.trim(),
        onboardingCompletedAt: nowIso,
        goalType: input.goalType,
        dailyReviewTarget: input.dailyReviewTarget,
      };

      const totalMarked = input.knownCharacters.length;

      const updatedRecords: KanjiProgressRecord[] = input.knownCharacters.map(
        (character, idx) => {
          const prev =
            currentProgress[character] ?? createDefaultKanjiRecord(character);
          const spreadDays = spreadReviewDays(idx, totalMarked, 7, 35);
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
      );

      await Promise.all([
        this.uow.user.save(updatedUser),
        updatedRecords.length > 0
          ? this.uow.progress.saveMany(updatedRecords)
          : Promise.resolve(),
      ]);

      return { updatedUser, updatedRecords };
    });
  }
}
