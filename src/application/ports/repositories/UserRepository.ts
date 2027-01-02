import type { User } from '@/domain/entities/user';

export interface UserRepository {
  get(): Promise<User>;
  save(user: User): Promise<void>;
  clear(): Promise<void>;
}
