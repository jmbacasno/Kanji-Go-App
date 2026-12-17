import type {
  KanjiStrokeData,
  KanjiVGStroke,
  KanjiVGStrokeNumber,
} from '@/domain/entities/stroke';
import type { StrokeRepository } from '@/domain/repositories/StrokeRepository';
import type { KanjiDexieDb } from '@/infrastructure/persistence/indexeddb/KanjiDexieDb';

const KANJIVG_CDN_BASE =
  'https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji';

function getKanjiCode(kanji: string): string | null {
  const codePoint = kanji.codePointAt(0);
  if (codePoint === undefined) return null;
  return codePoint.toString(16).padStart(5, '0');
}

function parseKanjiVgSvg(svgText: string, code: string): KanjiStrokeData | null {
  const svg = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (svg.querySelector('parsererror')) {
    return null;
  }

  const paths: KanjiVGStroke[] = [...svg.querySelectorAll('path')]
    .map((p, idx) => ({
      id: p.getAttribute('id') ?? `${code}-s${idx + 1}`,
      d: p.getAttribute('d') ?? '',
      type: p.getAttribute('kvg:type') ?? '',
    }))
    .filter((p) => p.d.length > 0);

  if (paths.length === 0) {
    return null;
  }

  const nums: KanjiVGStrokeNumber[] = [];
  for (const textEl of [...svg.querySelectorAll('text')]) {
    const transform = textEl.getAttribute('transform') ?? '';
    const match = transform.match(/matrix\([^)]*\s+([\d.-]+)\s+([\d.-]+)\)/);
    const n = Number.parseInt(textEl.textContent?.trim() ?? '', 10);
    if (match && Number.isFinite(n)) {
      nums.push({
        x: Number.parseFloat(match[1]),
        y: Number.parseFloat(match[2]),
        n,
      });
    }
  }

  return { code, paths, nums };
}

export class KanjiVgStrokeRepository implements StrokeRepository {
  private fallbackCache: Record<string, KanjiStrokeData> | null = null;

  constructor(
    private readonly db: KanjiDexieDb,
    private readonly fallbackUrl: string = '/data/kanjivgStrokes.json'
  ) {}

  private async loadFallbackMap(): Promise<Record<string, KanjiStrokeData>> {
    if (this.fallbackCache) return this.fallbackCache;
    try {
      const res = await fetch(this.fallbackUrl);
      if (!res.ok) return {};
      const parsed = (await res.json()) as Record<string, KanjiStrokeData>;
      this.fallbackCache = parsed;
      return parsed;
    } catch {
      return {};
    }
  }

  async getStrokes(kanji: string): Promise<KanjiStrokeData | null> {
    const code = getKanjiCode(kanji);
    if (!code) return null;

    try {
      const dbCached = await this.db.strokeCache.get(code);
      if (dbCached && dbCached.paths.length > 0) {
        return {
          code: dbCached.code,
          paths: dbCached.paths,
          nums: dbCached.nums,
        };
      }
    } catch {
      // Continue to CDN fetch if IndexedDB read fails
    }

    try {
      const res = await fetch(`${KANJIVG_CDN_BASE}/${code}.svg`);
      if (res.ok) {
        const parsed = parseKanjiVgSvg(await res.text(), code);
        if (parsed) {
          void this.db.strokeCache
            .put({
              ...parsed,
              cachedAt: new Date().toISOString(),
            })
            .catch(() => {
              // Ignore cache write errors
            });
          return parsed;
        }
      }
    } catch {
      // Fall back to static fallback JSON when offline
    }

    const fallbackMap = await this.loadFallbackMap();
    const fallback = fallbackMap[kanji];
    if (fallback) {
      return {
        code: fallback.code,
        paths: fallback.paths,
        nums: fallback.nums,
      };
    }

    return null;
  }
}
