import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { LocalStorageClient } from '@/infrastructure/clients/LocalStorageClient';
import {
  readSeedState,
  writeSeedState,
} from '@/infrastructure/seeds/seedState';

const KANJI_SEED_VERSION = 1;
const DEFAULT_KANJI_DATA_URL = '/data/joyoKanji.json';

type RawJsonKanji = Omit<KanjiEntry, 'unicode'>;

export async function seedKanji(
  kanjiRepository: KanjiRepository,
  storageClient: LocalStorageClient,
  dataUrl: string = DEFAULT_KANJI_DATA_URL
): Promise<void> {
  const [existingCount, seedState] = await Promise.all([
    kanjiRepository.count(),
    Promise.resolve(readSeedState(storageClient)),
  ]);

  if (existingCount > 0 && seedState.kanjiVersion === KANJI_SEED_VERSION) {
    return;
  }

  const res = await fetch(dataUrl);
  if (!res.ok) {
    throw new Error(`Failed to seed static kanji dataset (${res.status})`);
  }

  const rawList = (await res.json()) as RawJsonKanji[];
  const entries: KanjiEntry[] = rawList.map((item, idx) => ({
    ...item,
    learningOrder: item.learningOrder ?? idx + 1,
    unicode: (item.character.codePointAt(0) ?? 0).toString(16).padStart(5, '0'),
  }));

  await kanjiRepository.saveMany(entries);
  writeSeedState(storageClient, { kanjiVersion: KANJI_SEED_VERSION });
}
