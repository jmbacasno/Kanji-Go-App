import type { UserRecord } from '@/domain/entities/user';

export interface UserRepository {
  get(): Promise<UserRecord>;
  save(user: UserRecord): Promise<void>;
  clear(): Promise<void>;
}
