import { useQuery } from '@tanstack/react-query';
import { loadStrokes } from '@/services/kanjiStrokeService';
import type { KanjiStrokeData } from '@/types/kanji';

export function useStrokes(kanji: string | null | undefined) {
  return useQuery<KanjiStrokeData, Error>({
    queryKey: ['strokes', kanji ?? ''],
    queryFn: async () => {
      const target = kanji?.trim();
      if (!target) {
        throw new Error('No kanji character provided');
      }
      const data = await loadStrokes(target);
      if (!data) {
        throw new Error(`No strokes for ${target}`);
      }
      return data;
    },
    enabled: Boolean(kanji),
    staleTime: Infinity,
    gcTime: 1000 * 60 * 30,
  });
}
