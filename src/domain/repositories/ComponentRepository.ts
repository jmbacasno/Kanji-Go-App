import type {
  ComponentEntry,
  KanjiComponentsEntry,
} from '@/domain/entities/kanji';

export interface ComponentRepository {
  getAllComponents(): Promise<ComponentEntry[]>;
  getAllKanjiComponents(): Promise<KanjiComponentsEntry[]>;
  getByCharacter(character: string): Promise<KanjiComponentsEntry | null>;
  countComponents(): Promise<number>;
  countKanjiComponents(): Promise<number>;
  saveComponents(entries: ComponentEntry[]): Promise<void>;
  saveKanjiComponents(entries: KanjiComponentsEntry[]): Promise<void>;
  clearComponents(): Promise<void>;
  clearKanjiComponents(): Promise<void>;
}
