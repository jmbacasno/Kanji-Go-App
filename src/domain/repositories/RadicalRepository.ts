import type { RadicalEntry } from '@/domain/entities/kanji';

export interface RadicalRepository {
  getAll(): Promise<RadicalEntry[]>;
  getByRadical(radical: string): Promise<RadicalEntry | null>;
  count(): Promise<number>;
  saveMany(entries: RadicalEntry[]): Promise<void>;
  clear(): Promise<void>;
}
