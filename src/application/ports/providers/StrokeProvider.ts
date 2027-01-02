import type { KanjiStrokeData } from '@/domain/entities/stroke';

export interface StrokeProvider {
  fetchStrokeData(code: string): Promise<KanjiStrokeData | null>;
  getStrokeDataMap(): Promise<Record<string, KanjiStrokeData> | null>;
}
