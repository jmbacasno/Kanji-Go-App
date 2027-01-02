import type { StrokeProvider } from '@/application/ports/providers/StrokeProvider';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import { hexCodeToCharacter } from '@/shared/utils/unicode';

const BUNDLED_STROKES_URL = '/data/kanji-strokes.json';

/**
 * Lazily loads the bundled `kanji-strokes.json` (keyed by kanji character) once
 * into memory for instant, offline-capable lookups across the kanji deck.
 */
export class BundledKanjiStrokeProvider implements StrokeProvider {
  private bundlePromise: Promise<Record<string, KanjiStrokeData> | null> | null =
    null;

  constructor(private readonly bundleUrl: string = BUNDLED_STROKES_URL) {}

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
    const character = hexCodeToCharacter(code);
    if (!character) return null;
    const bundle = await this.loadBundle();
    const bundled = bundle?.[character];
    if (bundled && bundled.paths.length > 0) {
      return bundled;
    }
    return null;
  }

  async getStrokeDataMap(): Promise<Record<string, KanjiStrokeData> | null> {
    return this.loadBundle();
  }
}

export const bundledKanjiStrokeProvider = new BundledKanjiStrokeProvider();
