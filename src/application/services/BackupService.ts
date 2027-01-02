import {
  createBackupDto,
  validateBackupDto,
} from '@/application/dtos/BackupFileDto';
import type { KanjiProgress } from '@/domain/entities/progress';
import type { QuizLog } from '@/domain/entities/quiz';
import type { ReviewLog } from '@/domain/entities/reviewLog';
import { DEFAULT_USER, type User } from '@/domain/entities/user';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import { normalizeGoalType } from '@/domain/services/studyGoals';

export class BackupService {
  constructor(private readonly uow: UnitOfWork) {}

  exportFromState(
    user: User,
    progress: Record<string, KanjiProgress>,
    quizHistory: readonly QuizLog[] = [],
    reviewLogs: readonly ReviewLog[] = []
  ): string {
    return JSON.stringify(
      createBackupDto(user, progress, quizHistory, reviewLogs),
      null,
      2
    );
  }

  async markExported(): Promise<User> {
    const current = await this.uow.user.get();
    const updated: User = {
      ...current,
      lastBackupExportAt: new Date().toISOString(),
    };
    await this.uow.user.save(updated);
    return updated;
  }

  async importBackup(raw: string): Promise<
    | {
        ok: true;
        user: User;
        progress: Record<string, KanjiProgress>;
      }
    | { ok: false; error: string }
  > {
    const validation = validateBackupDto(raw);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const { payload } = validation;
    const nowIso = new Date().toISOString();
    const rawUser = payload.user;
    const nextUser: User = {
      displayName:
        typeof rawUser.displayName === 'string'
          ? rawUser.displayName.trim()
          : DEFAULT_USER.displayName,
      onboardingCompletedAt:
        typeof rawUser.onboardingCompletedAt === 'string' &&
        rawUser.onboardingCompletedAt
          ? rawUser.onboardingCompletedAt
          : payload.exportedAt || nowIso,
      lastBackupExportAt:
        rawUser.lastBackupExportAt ?? DEFAULT_USER.lastBackupExportAt,
      goalType: normalizeGoalType(rawUser.goalType ?? DEFAULT_USER.goalType),
      dailyReviewTarget:
        typeof rawUser.dailyReviewTarget === 'number' &&
        Number.isFinite(rawUser.dailyReviewTarget) &&
        rawUser.dailyReviewTarget >= 1
          ? rawUser.dailyReviewTarget
          : DEFAULT_USER.dailyReviewTarget,
      theme:
        rawUser.theme === 'light' || rawUser.theme === 'dark'
          ? rawUser.theme
          : DEFAULT_USER.theme,
      soundEnabled:
        typeof rawUser.soundEnabled === 'boolean'
          ? rawUser.soundEnabled
          : DEFAULT_USER.soundEnabled,
    };

    const nextProgress: Record<string, KanjiProgress> = {};
    for (const item of payload.progress) {
      nextProgress[item.character] = item;
    }

    const historyToSave = payload.quizHistory ?? [];
    const reviewLogsToSave = payload.reviewLogs ?? [];

    await this.uow.transaction(async () => {
      await Promise.all([
        this.uow.progress.clear(),
        this.uow.quizHistory.clear(),
        this.uow.reviewLogs.clear(),
      ]);

      await Promise.all([
        this.uow.user.save(nextUser),
        payload.progress.length > 0
          ? this.uow.progress.saveMany(payload.progress)
          : Promise.resolve(),
        historyToSave.length > 0
          ? this.uow.quizHistory.saveMany(historyToSave)
          : Promise.resolve(),
        reviewLogsToSave.length > 0
          ? this.uow.reviewLogs.saveMany(reviewLogsToSave)
          : Promise.resolve(),
      ]);
    });

    return {
      ok: true,
      user: nextUser,
      progress: nextProgress,
    };
  }

  async resetAllData(): Promise<{
    user: User;
  }> {
    await this.uow.transaction(async () => {
      await Promise.all([
        this.uow.user.clear(),
        this.uow.progress.clear(),
        this.uow.quizHistory.clear(),
        this.uow.reviewLogs.clear(),
      ]);
    });
    return {
      user: { ...DEFAULT_USER },
    };
  }
}
