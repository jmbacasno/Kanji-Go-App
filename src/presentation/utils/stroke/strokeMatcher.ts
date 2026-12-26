import {
  angleDiffDeg,
  chordAngleDeg,
  distanceBetween,
  meanDistance,
  polylineLength,
  resamplePolyline,
  type StrokePoint,
} from '@/presentation/utils/stroke/geometry';

/** A KanjiVG stroke prepared once, reused for every attempt. */
export interface SampledStroke {
  points: StrokePoint[];
  totalLength: number;
  resampled: StrokePoint[];
}

export type MatchFailure =
  | 'too-few-points'
  | 'too-short'
  | 'wrong-direction'
  | 'wrong-start'
  | 'wrong-end'
  | 'wrong-angle'
  | 'wrong-shape'
  | 'wrong-order';

export interface MatchResult {
  matched: boolean;
  reason?: MatchFailure;
}

export interface MatchOptions {
  sampleCount: number;
  glyphSize: number;
  minLengthRatio: number;
  endpointRatio: number;
  curveRatio: number;
  maxAngleDiffDeg: number;
  dotLength: number;
  chordMinLength: number;
}

export const DEFAULT_MATCH_OPTIONS: MatchOptions = {
  sampleCount: 16,
  glyphSize: 109,
  minLengthRatio: 0.42,
  endpointRatio: 0.36,
  curveRatio: 0.28,
  maxAngleDiffDeg: 65,
  dotLength: 16,
  chordMinLength: 28,
};

/** Prepare a KanjiVG stroke once, so attempts don't recompute it. */
export function prepareTarget(
  points: readonly StrokePoint[],
  totalLength: number = polylineLength(points),
  sampleCount: number = DEFAULT_MATCH_OPTIONS.sampleCount
): SampledStroke {
  return {
    points: [...points],
    totalLength,
    resampled: resamplePolyline(points, sampleCount),
  };
}

function fail(reason: MatchFailure): MatchResult {
  return { matched: false, reason };
}

/**
 * Compare one drawn stroke to one target stroke.
 * Both must be in KanjiVG glyph space (0..109).
 */
export function matchStroke(
  userPoints: readonly StrokePoint[],
  target: SampledStroke,
  options: Partial<MatchOptions> = {}
): MatchResult {
  const o = { ...DEFAULT_MATCH_OPTIONS, ...options };

  if (userPoints.length < 2 || target.points.length < 2) {
    return fail('too-few-points');
  }

  const userLen = polylineLength(userPoints);
  const targetLen = target.totalLength;
  const isDot = targetLen < o.dotLength;

  const minLen = isDot ? 3 : Math.max(8, targetLen * o.minLengthRatio);
  if (userLen < minLen) return fail('too-short');

  const user = resamplePolyline(userPoints, o.sampleCount);
  const ref = target.resampled;
  const n = o.sampleCount;

  const forwardMean = meanDistance(user, ref);
  const reverseMean = meanDistance(user, [...ref].reverse());

  const maxTol = o.glyphSize * 0.25;
  const endpointTol = Math.min(maxTol, Math.max(18, targetLen * o.endpointRatio));
  const curveTol = Math.min(maxTol, Math.max(16, targetLen * o.curveRatio));

  if (!isDot && reverseMean + 3 < forwardMean) {
    return fail('wrong-direction');
  }

  if (distanceBetween(user[0], ref[0]) > endpointTol) return fail('wrong-start');
  if (distanceBetween(user[n - 1], ref[n - 1]) > endpointTol) return fail('wrong-end');

  if (!isDot && targetLen >= o.chordMinLength) {
    const diff = angleDiffDeg(chordAngleDeg(user), chordAngleDeg(ref));
    if (diff > o.maxAngleDiffDeg) return fail('wrong-angle');
  }

  if (forwardMean > curveTol) return fail('wrong-shape');

  return { matched: true };
}

/**
 * Match against the expected stroke, checking remaining strokes so out-of-order
 * strokes produce a clear 'wrong-order' failure instead of accepting or misreporting.
 */
export function matchExpectedStroke(
  userPoints: readonly StrokePoint[],
  expected: SampledStroke,
  otherRemaining: readonly SampledStroke[],
  options: Partial<MatchOptions> = {}
): MatchResult {
  const result = matchStroke(userPoints, expected, options);
  if (otherRemaining.length === 0) return result;

  const o = { ...DEFAULT_MATCH_OPTIONS, ...options };
  const user = resamplePolyline(userPoints, o.sampleCount);
  const expectedMean = meanDistance(user, expected.resampled);

  for (const other of otherRemaining) {
    const otherResult = matchStroke(userPoints, other, options);
    if (!otherResult.matched) continue;
    const otherMean = meanDistance(user, other.resampled);
    if (otherMean < expectedMean * 0.7) {
      return fail('wrong-order');
    }
  }

  return result;
}
