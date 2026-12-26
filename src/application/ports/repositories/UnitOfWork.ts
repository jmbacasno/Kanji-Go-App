import type { ActivityRepository } from '@/application/ports/repositories/ActivityRepository';
import type { ComponentRepository } from '@/application/ports/repositories/ComponentRepository';
import type { KanjiRepository } from '@/application/ports/repositories/KanjiRepository';
import type { ProgressRepository } from '@/application/ports/repositories/ProgressRepository';
import type { QuizHistoryRepository } from '@/application/ports/repositories/QuizHistoryRepository';
import type { RadicalRepository } from '@/application/ports/repositories/RadicalRepository';
import type { StrokeCacheRepository } from '@/application/ports/repositories/StrokeCacheRepository';
import type { UserRepository } from '@/application/ports/repositories/UserRepository';

export interface UnitOfWork {
  readonly kanji: KanjiRepository;
  readonly radicals: RadicalRepository;
  readonly components: ComponentRepository;
  readonly progress: ProgressRepository;
  readonly activity: ActivityRepository;
  readonly quizHistory: QuizHistoryRepository;
  readonly strokeCache: StrokeCacheRepository;
  readonly user: UserRepository;
  transaction<T>(work: () => Promise<T>): Promise<T>;
}
