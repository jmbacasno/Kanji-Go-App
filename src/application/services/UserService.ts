import type { ThemePreference, User } from '@/domain/entities/user';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import { normalizeGoalType } from '@/domain/services/studyGoals';

export type UpdateUserInput = Partial<
  Pick<
    User,
    'displayName' | 'goalType' | 'dailyReviewTarget' | 'theme' | 'soundEnabled'
  >
>;

export class UserService {
  constructor(private readonly uow: UnitOfWork) {}

  async get(): Promise<User> {
    return this.uow.user.get();
  }

  async update(partial: UpdateUserInput): Promise<User> {
    const current = await this.uow.user.get();
    const nextUser: User = {
      ...current,
      displayName:
        partial.displayName !== undefined
          ? partial.displayName.trim()
          : current.displayName,
      goalType:
        partial.goalType !== undefined
          ? normalizeGoalType(partial.goalType)
          : current.goalType,
      dailyReviewTarget:
        partial.dailyReviewTarget !== undefined
          ? partial.dailyReviewTarget
          : current.dailyReviewTarget,
      theme: (partial.theme ?? current.theme) as ThemePreference,
      soundEnabled:
        partial.soundEnabled !== undefined
          ? partial.soundEnabled
          : current.soundEnabled,
    };
    await this.uow.user.save(nextUser);
    return nextUser;
  }
}
