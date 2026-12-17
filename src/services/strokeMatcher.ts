export interface StrokePoint {
  x: number;
  y: number;
}

export interface SampledStroke {
  points: StrokePoint[];
  totalLength: number;
}

export function distanceBetween(a: StrokePoint, b: StrokePoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function polylineLength(points: readonly StrokePoint[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i += 1) {
    len += distanceBetween(points[i - 1], points[i]);
  }
  return len;
}

export function sampleSvgPath(
  d: string,
  sampleCount: number = 32
): SampledStroke | null {
  if (typeof document === 'undefined' || !d) return null;

  const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  pathEl.setAttribute('d', d);

  const totalLength = pathEl.getTotalLength();
  if (!Number.isFinite(totalLength) || totalLength <= 0) {
    return null;
  }

  const points: StrokePoint[] = [];
  const count = Math.max(2, sampleCount);
  for (let i = 0; i < count; i += 1) {
    const dist = (i / (count - 1)) * totalLength;
    const pt = pathEl.getPointAtLength(dist);
    points.push({ x: pt.x, y: pt.y });
  }

  return { points, totalLength };
}

export function resamplePolyline(
  points: readonly StrokePoint[],
  targetCount: number = 16
): StrokePoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    return Array.from({ length: targetCount }, () => points[0]);
  }

  const total = polylineLength(points);
  if (total <= 0.001) {
    return Array.from({ length: targetCount }, () => points[0]);
  }

  const cumulative: number[] = [0];
  for (let i = 1; i < points.length; i += 1) {
    cumulative.push(cumulative[i - 1] + distanceBetween(points[i - 1], points[i]));
  }

  const result: StrokePoint[] = [];
  let segIdx = 0;

  for (let i = 0; i < targetCount; i += 1) {
    const targetDist = (i / (targetCount - 1)) * total;
    while (segIdx < cumulative.length - 2 && cumulative[segIdx + 1] < targetDist) {
      segIdx += 1;
    }
    const segStart = cumulative[segIdx];
    const segEnd = cumulative[segIdx + 1];
    const segLen = Math.max(0.0001, segEnd - segStart);
    const t = Math.max(0, Math.min(1, (targetDist - segStart) / segLen));

    const p0 = points[segIdx];
    const p1 = points[segIdx + 1] ?? p0;
    result.push({
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
    });
  }

  return result;
}

export function getAngleAtSampleIndex(
  points: readonly StrokePoint[],
  index: number
): number {
  if (points.length < 2) return 0;
  const i0 = Math.max(0, Math.min(points.length - 2, index));
  const i1 = Math.min(points.length - 1, i0 + 2);
  const p0 = points[i0];
  const p1 = points[i1];
  return (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
}

export function pointsToSvgPath(points: readonly StrokePoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} l 0.01 0.01`;
  }
  return points
    .map(
      (p, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`
    )
    .join(' ');
}

/**
 * High-tolerance stroke matcher comparing a user-drawn polyline against
 * a target KanjiVG stroke's sampled geometry.
 */
export function doesDrawnStrokeMatch(
  userPoints: readonly StrokePoint[],
  targetSampled: SampledStroke
): boolean {
  if (userPoints.length < 2 || targetSampled.points.length < 2) {
    return false;
  }

  const N = 16;
  const userResampled = resamplePolyline(userPoints, N);
  const targetResampled = resamplePolyline(targetSampled.points, N);

  const userLen = polylineLength(userResampled);
  const targetLen = targetSampled.totalLength;

  // Reject tiny accidental clicks on longer strokes
  const minRequiredLen = targetLen < 14 ? 4 : Math.max(8, targetLen * 0.28);
  if (userLen < minRequiredLen) {
    return false;
  }

  const startDist = distanceBetween(userResampled[0], targetResampled[0]);
  const endDist = distanceBetween(
    userResampled[N - 1],
    targetResampled[N - 1]
  );

  let forwardSum = 0;
  let reverseSum = 0;
  for (let i = 0; i < N; i += 1) {
    forwardSum += distanceBetween(userResampled[i], targetResampled[i]);
    reverseSum += distanceBetween(userResampled[i], targetResampled[N - 1 - i]);
  }
  const forwardMean = forwardSum / N;
  const reverseMean = reverseSum / N;

  // Generous high tolerance in 0..109 SVG coordinate space
  const endpointTolerance = Math.max(28, targetLen * 0.5);
  const curveTolerance = Math.max(24, targetLen * 0.36);

  if (startDist > endpointTolerance || endDist > endpointTolerance) {
    return false;
  }
  if (forwardMean > curveTolerance) {
    return false;
  }

  // Enforce stroke direction on non-dot strokes
  if (targetLen >= 16 && forwardMean > reverseMean + 3) {
    return false;
  }

  return true;
}
