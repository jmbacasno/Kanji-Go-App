import type {
  ComponentEntry,
  FilteredKanjiResult,
  KanjiEntry,
  KanjiFilterQuery,
} from '@/domain/entities/kanji';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import { buildFilteredKanjiResult } from '@/domain/services/kanjiLibraryEngine';

export class KanjiService {
  constructor(private readonly uow: UnitOfWork) {}

  async getAll(): Promise<KanjiEntry[]> {
    return this.uow.kanji.getAll();
  }

  async getComponentsForKanji(character: string): Promise<ComponentEntry[]> {
    const [entry, componentList] = await Promise.all([
      this.uow.components.getByCharacter(character),
      this.uow.components.getAllComponents(),
    ]);
    if (!entry || entry.components.length === 0) return [];
    const byKey = new Map(componentList.map((c) => [c.component, c]));
    return entry.components
      .map((key) => byKey.get(key))
      .filter((item): item is ComponentEntry => Boolean(item));
  }

  async getComponentByGlyph(glyph: string): Promise<ComponentEntry | null> {
    const trimmed = glyph.trim();
    if (!trimmed) return null;
    const componentList = await this.uow.components.getAllComponents();
    return (
      componentList.find(
        (c) => c.display === trimmed || c.component === trimmed
      ) ?? null
    );
  }

  async getWithFilters(filters: KanjiFilterQuery): Promise<FilteredKanjiResult> {
    const [
      kanjiList,
      componentList,
      kanjiComponentsList,
      progress,
      user,
    ] = await Promise.all([
      this.uow.kanji.getAll(),
      this.uow.components.getAllComponents(),
      this.uow.components.getAllKanjiComponents(),
      this.uow.progress.getAll(),
      this.uow.user.get(),
    ]);

    return buildFilteredKanjiResult({
      kanjiList,
      componentList,
      kanjiComponentsList,
      progress,
      goalType: user.goalType,
      filters,
    });
  }
}
