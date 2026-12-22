import type {
  KanjiStrokeData,
  KanjiVGStroke,
  KanjiVGStrokeNumber,
} from '@/domain/entities/stroke';
import type { StrokeProvider } from '@/domain/repositories/StrokeProvider';

const DEFAULT_KANJIVG_CDN_BASE =
  'https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji';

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

export class KanjiVgCdnClient implements StrokeProvider {
  constructor(private readonly baseUrl: string = DEFAULT_KANJIVG_CDN_BASE) {}

  async fetchStrokeData(code: string): Promise<KanjiStrokeData | null> {
    try {
      const res = await fetch(`${this.baseUrl}/${code}.svg`);
      if (!res.ok) return null;
      return parseKanjiVgSvg(await res.text(), code);
    } catch {
      return null;
    }
  }
}

export const kanjiVgCdnClient = new KanjiVgCdnClient();
