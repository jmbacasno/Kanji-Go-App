import type { KanjiStrokeGroup } from '@/domain/entities/stroke';
import type { MatchFailure } from '@/presentation/utils/stroke/strokeMatcher';

export function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function selectMissingComponentGroup(
  groups: readonly KanjiStrokeGroup[] | undefined,
  totalStrokes: number,
  seedKey: string
): KanjiStrokeGroup | null {
  if (!groups || groups.length < 2 || totalStrokes < 3) {
    return null;
  }

  const valid = groups.filter(
    (g) =>
      g.strokeIndices.length >= 1 &&
      g.strokeIndices.length < totalStrokes &&
      totalStrokes - g.strokeIndices.length >= 1
  );
  if (valid.length === 0) return null;

  const multiStroke = valid.filter((g) => g.strokeIndices.length >= 2);
  const candidates = multiStroke.length > 0 ? multiStroke : valid;
  return candidates[hashSeed(seedKey) % candidates.length];
}

const POSITION_LABELS: Record<string, string> = {
  kamae: 'enclosure',
  kamae1: 'enclosure',
  kamae2: 'enclosure',
  tare: 'top-left',
  nyo: 'bottom-left',
  nyoc: 'bottom-left',
};

export function formatGroupPositionLabel(position?: string): string {
  if (!position) return 'part';
  const normalized = position.replace(/\d+$/, '').trim();
  const mapped = POSITION_LABELS[position] ?? POSITION_LABELS[normalized];
  if (mapped) return `${mapped} part`;
  return `${normalized.replace(/-/g, ' ')} part`;
}

export function getMismatchMessage(
  stepNumber: number,
  isMissingMode: boolean,
  reason?: MatchFailure
): string {
  const label = isMissingMode ? `missing stroke ${stepNumber}` : `stroke ${stepNumber}`;
  switch (reason) {
    case 'wrong-order':
      return `That looks like a later stroke — draw ${label} first`;
    case 'wrong-direction':
      return `Right shape, wrong direction for ${label}`;
    case 'too-short':
      return `${label[0].toUpperCase()}${label.slice(1)} was too short`;
    case 'wrong-start':
      return `Start closer to where ${label} begins`;
    case 'wrong-end':
      return `End closer to where ${label} finishes`;
    case 'wrong-angle':
      return `Check the angle of ${label}`;
    default:
      return `Not quite ${label}`;
  }
}
