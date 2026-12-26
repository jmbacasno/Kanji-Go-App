import type { ComponentEntry } from '@/domain/entities/kanji';

export function getComponentPosition(
  option: Pick<ComponentEntry, 'radicalNumber'>
): 'L' | 'R' | undefined {
  if (option.radicalNumber === 170) return 'L';
  if (option.radicalNumber === 163) return 'R';
  return undefined;
}
