import type {
  ComponentEntry,
  KanjiComponentsEntry,
} from '@/domain/entities/kanji';
import type { ComponentRepository } from '@/application/ports/repositories/ComponentRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';

export class IndexedDbComponentRepository implements ComponentRepository {
  constructor(private readonly db: DexieClient) {}

  async getAllComponents(): Promise<ComponentEntry[]> {
    const rows = await this.db.components.toArray();
    rows.sort((a, b) => {
      if (a.strokeCount !== b.strokeCount) return a.strokeCount - b.strokeCount;
      return a.componentNumber - b.componentNumber;
    });
    return rows;
  }

  async getAllKanjiComponents(): Promise<KanjiComponentsEntry[]> {
    return this.db.kanjiComponents.toArray();
  }

  async getByCharacter(
    character: string
  ): Promise<KanjiComponentsEntry | null> {
    const row = await this.db.kanjiComponents.get(character);
    return row ?? null;
  }

  async countComponents(): Promise<number> {
    return this.db.components.count();
  }

  async countKanjiComponents(): Promise<number> {
    return this.db.kanjiComponents.count();
  }

  async saveComponents(entries: ComponentEntry[]): Promise<void> {
    if (entries.length === 0) return;
    await this.db.components.bulkPut(entries);
  }

  async saveKanjiComponents(entries: KanjiComponentsEntry[]): Promise<void> {
    if (entries.length === 0) return;
    await this.db.kanjiComponents.bulkPut(entries);
  }

  async clearComponents(): Promise<void> {
    await this.db.components.clear();
  }

  async clearKanjiComponents(): Promise<void> {
    await this.db.kanjiComponents.clear();
  }
}
