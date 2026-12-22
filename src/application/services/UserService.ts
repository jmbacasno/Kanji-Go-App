import type { UserRecord } from '@/domain/entities/user';
import type { UnitOfWork } from '@/domain/repositories/UnitOfWork';

export type UpdateUserInput = Partial<
  Pick<UserRecord, 'displayName' | 'dateOfBirth'>
>;

export class UserService {
  constructor(private readonly uow: UnitOfWork) {}

  async get(): Promise<UserRecord> {
    return this.uow.user.get();
  }

  async update(partial: UpdateUserInput): Promise<UserRecord> {
    const current = await this.uow.user.get();
    const nextUser: UserRecord = {
      ...current,
      displayName:
        partial.displayName !== undefined
          ? partial.displayName.trim()
          : current.displayName,
      dateOfBirth:
        partial.dateOfBirth !== undefined
          ? partial.dateOfBirth?.trim()
            ? partial.dateOfBirth.trim()
            : null
          : current.dateOfBirth,
    };
    await this.uow.user.save(nextUser);
    return nextUser;
  }
}
