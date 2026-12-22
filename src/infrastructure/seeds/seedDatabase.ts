import type { ComponentRepository } from '@/domain/repositories/ComponentRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { RadicalRepository } from '@/domain/repositories/RadicalRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';
import { seedComponents } from '@/infrastructure/seeds/seedComponents';
import { seedKanji } from '@/infrastructure/seeds/seedKanji';
import { seedRadicals } from '@/infrastructure/seeds/seedRadicals';

export async function seedDatabase(deps: {
  kanjiRepository: KanjiRepository;
  radicalRepository: RadicalRepository;
  componentRepository: ComponentRepository;
  db: DexieClient;
}): Promise<void> {
  await seedKanji(deps.kanjiRepository, deps.db);
  await seedRadicals(deps.radicalRepository, deps.db);
  await seedComponents(
    deps.componentRepository,
    deps.kanjiRepository,
    deps.radicalRepository,
    deps.db
  );
}
