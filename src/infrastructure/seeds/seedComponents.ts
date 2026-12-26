import type {
  ComponentEntry,
  KanjiComponentsEntry,
} from '@/domain/entities/kanji';
import type { ComponentRepository } from '@/application/ports/repositories/ComponentRepository';
import type { KanjiRepository } from '@/application/ports/repositories/KanjiRepository';

const DEFAULT_COMPONENTS_DATA_URL = '/data/components.json';
const DEFAULT_KANJI_COMPONENTS_DATA_URL = '/data/kanjiComponents.json';

interface RawComponentRow {
  component: string;
  component_number: number;
  display: string;
  radical_number: number | null;
  strokes: number;
  meanings: string[];
}

interface RawKanjiComponentsJson {
  version?: string;
  kanji: Record<string, string[]>;
}

export async function seedComponents(
  componentRepository: ComponentRepository,
  kanjiRepository: KanjiRepository,
  componentsDataUrl: string = DEFAULT_COMPONENTS_DATA_URL,
  kanjiComponentsDataUrl: string = DEFAULT_KANJI_COMPONENTS_DATA_URL
): Promise<void> {
  const [existingCompCount, existingMapCount] = await Promise.all([
    componentRepository.countComponents(),
    componentRepository.countKanjiComponents(),
  ]);

  if (existingCompCount > 0 && existingMapCount > 0) {
    return;
  }

  const [componentsRes, kanjiComponentsRes, kanjiList] = await Promise.all([
    fetch(componentsDataUrl),
    fetch(kanjiComponentsDataUrl),
    kanjiRepository.getAll(),
  ]);

  if (!componentsRes.ok) {
    throw new Error(`Failed to seed components dataset (${componentsRes.status})`);
  }
  if (!kanjiComponentsRes.ok) {
    throw new Error(
      `Failed to seed kanjiComponents dataset (${kanjiComponentsRes.status})`
    );
  }

  const rawComponents = (await componentsRes.json()) as RawComponentRow[];
  const rawKanjiComponents =
    (await kanjiComponentsRes.json()) as RawKanjiComponentsJson;
  const kradMap = rawKanjiComponents.kanji ?? {};

  const componentEntries: ComponentEntry[] = rawComponents.map((item) => ({
    component: item.component,
    componentNumber: item.component_number,
    display: item.display,
    radicalNumber: item.radical_number ?? null,
    strokes: item.strokes,
    meanings: Array.isArray(item.meanings) ? item.meanings : [],
  }));

  const kanjiEntries: KanjiComponentsEntry[] = [];
  for (const k of kanjiList) {
    const rawParts = kradMap[k.character];
    if (!rawParts || rawParts.length === 0) continue;

    kanjiEntries.push({
      character: k.character,
      components: Array.from(new Set(rawParts)),
    });
  }

  await componentRepository.clearComponents();
  await componentRepository.clearKanjiComponents();
  await componentRepository.saveComponents(componentEntries);
  await componentRepository.saveKanjiComponents(kanjiEntries);
}
