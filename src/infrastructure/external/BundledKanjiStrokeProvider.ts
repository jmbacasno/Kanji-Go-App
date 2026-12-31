import type { StrokeProvider } from '@/application/ports/providers/StrokeProvider';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import { kanjiVgCdnClient } from '@/infrastructure/external/KanjiVgCdnClient';

const BUNDLED_STROKES_URL = '/data/kanji-strokes.json';

/**
 * Lazily loads the bundled `kanji-strokes.json` once into memory for instant,
 * offline-capable stroke lookups across the kanji deck, and falls back to
 * KanjiVG CDN for characters outside the bundle (e.g. rare Scanner kanji).
 */
export class BundledKanjiStrokeProvider implements StrokeProvider {
  private bundlePromise: Promise<Record<string, KanjiStrokeData> | null> | null =
    null;

  constructor(
    private readonly fallbackProvider: StrokeProvider = kanjiVgCdnClient,
    private readonly bundleUrl: string = BUNDLED_STROKES_URL
  ) {}

  private loadBundle(): Promise<Record<string, KanjiStrokeData> | null> {
    if (!this.bundlePromise) {
      this.bundlePromise = fetch(this.bundleUrl)
        .then(async (res) => {
          if (!res.ok) return null;
          return (await res.json()) as Record<string, KanjiStrokeData>;
        })
        .catch(() => null);
    }
    return this.bundlePromise;
  }

  async fetchStrokeData(code: string): Promise<KanjiStrokeData | null> {
    const bundle = await this.loadBundle();
    const bundled = bundle?.[code];
    if (bundled && bundled.paths.length > 0) {
      return bundled;
    }
    return this.fallbackProvider.fetchStrokeData(code);
  }
}

export const bundledKanjiStrokeProvider = new BundledKanjiStrokeProvider();
