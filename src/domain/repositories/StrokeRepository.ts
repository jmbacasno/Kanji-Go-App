import type { KanjiStrokeData } from '@/domain/entities/stroke';

export interface StrokeRepository {
  getStrokes(kanji: string): Promise<KanjiStrokeData | null>;
}
