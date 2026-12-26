import type { StrokePoint } from '@/presentation/utils/stroke/geometry';
import {
  prepareTarget,
  type SampledStroke,
} from '@/presentation/utils/stroke/strokeMatcher';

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

  return prepareTarget(points, totalLength);
}

export function pointsToSvgPath(points: readonly StrokePoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} l 0.01 0.01`;
  }
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');
}
