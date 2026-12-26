import type { KanjiStrokeData } from '@/domain/entities/stroke';
import type { StrokeProvider } from '@/application/ports/providers/StrokeProvider';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';

function getKanjiCode(kanji: string): string | null {
  const codePoint = kanji.codePointAt(0);
  if (codePoint === undefined) return null;
  return codePoint.toString(16).padStart(5, '0');
}

export class StrokeService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly strokeProvider: StrokeProvider
  ) {}

  async getStrokes(character: string): Promise<KanjiStrokeData | null> {
    const code = getKanjiCode(character);
    if (!code) return null;

    try {
      const cached = await this.uow.strokeCache.getByCharacter(character);
      if (cached && cached.paths.length > 0 && Array.isArray(cached.groups)) {
        return {
          code: cached.code,
          paths: cached.paths,
          nums: cached.nums,
          groups: cached.groups,
        };
      }
    } catch {
      // Continue to remote fetch if IndexedDB read fails
    }

    const fetched = await this.strokeProvider.fetchStrokeData(code);
    if (!fetched) return null;

    void this.uow.strokeCache
      .save({
        character,
        ...fetched,
        cachedAt: new Date().toISOString(),
      })
      .catch(() => {
        // Ignore cache write errors
      });

    return fetched;
  }
}
