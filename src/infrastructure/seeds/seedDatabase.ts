import type { ComponentRepository } from '@/application/ports/repositories/ComponentRepository';
import type { KanjiRepository } from '@/application/ports/repositories/KanjiRepository';
import type { RadicalRepository } from '@/application/ports/repositories/RadicalRepository';
import { seedComponents } from '@/infrastructure/seeds/seedComponents';
import { seedKanji } from '@/infrastructure/seeds/seedKanji';
import { seedRadicals } from '@/infrastructure/seeds/seedRadicals';

export async function seedDatabase(deps: {
  kanjiRepository: KanjiRepository;
  radicalRepository: RadicalRepository;
  componentRepository: ComponentRepository;
}): Promise<void> {
  await seedKanji(deps.kanjiRepository);
  await seedRadicals(deps.radicalRepository);
  await seedComponents(deps.componentRepository, deps.kanjiRepository);
}
