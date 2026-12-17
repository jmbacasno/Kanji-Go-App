import { KANJIVG_DATA } from '@/data/kanjivgStrokes';
import { kanjiDb } from '@/db/kanjiDb';
import type {
  KanjiStrokeData,
  KanjiVGStroke,
  KanjiVGStrokeNumber,
} from '@/types/kanji';

const KANJIVG_CDN_BASE =
  'https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji';

export function getKanjiCode(kanji: string): string | null {
  const codePoint = kanji.codePointAt(0);
  if (codePoint === undefined) return null;
  return codePoint.toString(16).padStart(5, '0');
}

export function parseKanjiVgSvg(
  svgText: string,
  code: string
): KanjiStrokeData | null {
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
    const match = transform.match(
      /matrix\([^)]*\s+([\d.-]+)\s+([\d.-]+)\)/
    );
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

export async function loadStrokes(
  kanji: string
): Promise<KanjiStrokeData | null> {
  const code = getKanjiCode(kanji);
  if (!code) return null;

  try {
    const dbCached = await kanjiDb.strokeCache.get(code);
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
        void kanjiDb.strokeCache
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
    // Fall back to bundled data when offline
  }

  const bundled = KANJIVG_DATA[kanji];
  if (bundled) {
    return {
      code: bundled.code,
      paths: bundled.paths,
      nums: bundled.nums,
    };
  }

  return null;
}
