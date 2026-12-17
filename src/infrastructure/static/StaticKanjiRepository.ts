import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';

type RawJsonKanji = Omit<KanjiEntry, 'unicode'>;

export class StaticKanjiRepository implements KanjiRepository {
  private cache: KanjiEntry[] | null = null;
  private loadingPromise: Promise<KanjiEntry[]> | null = null;

  constructor(private readonly dataUrl: string = '/data/joyoKanji.json') {}

  async getAll(): Promise<KanjiEntry[]> {
    if (this.cache) {
      return this.cache;
    }

    if (!this.loadingPromise) {
      this.loadingPromise = fetch(this.dataUrl)
        .then(async (res) => {
          if (!res.ok) {
            throw new Error(`Failed to load static kanji dataset (${res.status})`);
          }
          const rawList = (await res.json()) as RawJsonKanji[];
          const normalized: KanjiEntry[] = rawList.map((item, idx) => ({
            ...item,
            learningOrder: item.learningOrder ?? idx + 1,
            unicode: (item.character.codePointAt(0) ?? 0)
              .toString(16)
              .padStart(5, '0'),
          }));
          this.cache = normalized;
          return normalized;
        })
        .catch((err) => {
          this.loadingPromise = null;
          throw err;
        });
    }

    return this.loadingPromise;
  }

  async getById(id: string): Promise<KanjiEntry | null> {
    const all = await this.getAll();
    return all.find((k) => k.id === id) ?? null;
  }

  async getByCharacter(character: string): Promise<KanjiEntry | null> {
    const all = await this.getAll();
    return all.find((k) => k.character === character) ?? null;
  }
}
