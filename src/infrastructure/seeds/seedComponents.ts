import type {
  ComponentEntry,
  KanjiComponentsEntry,
} from '@/domain/entities/kanji';
import type { ComponentRepository } from '@/application/ports/repositories/ComponentRepository';
import type { KanjiRepository } from '@/application/ports/repositories/KanjiRepository';

const DEFAULT_COMPONENTS_DATA_URL = '/data/components.json';

function hasCurrentComponentSchema(entry: ComponentEntry | undefined): boolean {
  return Boolean(
    entry &&
      typeof entry.strokeCount === 'number' &&
      typeof entry.componentNumber === 'number'
  );
}

export async function seedComponents(
  componentRepository: ComponentRepository,
  kanjiRepository: KanjiRepository,
  componentsDataUrl: string = DEFAULT_COMPONENTS_DATA_URL
): Promise<void> {
  const [existingCompCount, existingMapCount] = await Promise.all([
    componentRepository.countComponents(),
    componentRepository.countKanjiComponents(),
  ]);

  if (existingCompCount > 0 && existingMapCount > 0) {
    const existing = await componentRepository.getAllComponents();
    if (hasCurrentComponentSchema(existing[0])) {
      return;
    }
  }

  const [componentsRes, kanjiList] = await Promise.all([
    fetch(componentsDataUrl),
    kanjiRepository.getAll(),
  ]);

  if (!componentsRes.ok) {
    throw new Error(`Failed to seed components dataset (${componentsRes.status})`);
  }

  const componentEntries = (await componentsRes.json()) as ComponentEntry[];

  const kanjiEntries: KanjiComponentsEntry[] = [];
  for (const k of kanjiList) {
    if (!Array.isArray(k.components) || k.components.length === 0) continue;

    kanjiEntries.push({
      character: k.character,
      components: Array.from(new Set(k.components)),
    });
  }

  await componentRepository.clearComponents();
  await componentRepository.clearKanjiComponents();
  await componentRepository.saveComponents(componentEntries);
  await componentRepository.saveKanjiComponents(kanjiEntries);
}
