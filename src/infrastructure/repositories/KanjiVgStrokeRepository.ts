import type { KanjiStrokeData } from '@/domain/entities/stroke';
import type { StrokeCacheRepository } from '@/domain/repositories/StrokeCacheRepository';
import type { StrokeRepository } from '@/domain/repositories/StrokeRepository';
import type { KanjiVgCdnClient } from '@/infrastructure/clients/KanjiVgCdnClient';

function getKanjiCode(kanji: string): string | null {
  const codePoint = kanji.codePointAt(0);
  if (codePoint === undefined) return null;
  return codePoint.toString(16).padStart(5, '0');
}

export class KanjiVgStrokeRepository implements StrokeRepository {
  constructor(
    private readonly strokeCacheRepository: StrokeCacheRepository,
    private readonly cdnClient: KanjiVgCdnClient
  ) {}

  async getStrokes(kanji: string): Promise<KanjiStrokeData | null> {
    const code = getKanjiCode(kanji);
    if (!code) return null;

    try {
      const cached = await this.strokeCacheRepository.getByCode(code);
      if (cached && cached.paths.length > 0) {
        return {
          code: cached.code,
          paths: cached.paths,
          nums: cached.nums,
        };
      }
    } catch {
      // Continue to CDN fetch if IndexedDB read fails
    }

    const fetched = await this.cdnClient.fetchStrokeData(code);
    if (!fetched) return null;

    void this.strokeCacheRepository
      .save({
        ...fetched,
        cachedAt: new Date().toISOString(),
      })
      .catch(() => {
        // Ignore cache write errors
      });

    return fetched;
  }
}
