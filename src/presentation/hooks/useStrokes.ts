import { useQuery } from '@tanstack/react-query';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppServices } from '@/presentation/hooks/useAppServices';

export function useStrokes(kanji: string | null | undefined) {
  const { strokeService } = useAppServices();

  return useQuery<KanjiStrokeData, Error>({
    queryKey: queryKeys.strokes(kanji ?? ''),
    queryFn: async () => {
      const target = kanji?.trim();
      if (!target) {
        throw new Error('No kanji character provided');
      }
      const data = await strokeService.getStrokes(target);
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
