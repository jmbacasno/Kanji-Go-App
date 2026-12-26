export interface StrokePoint {
  x: number;
  y: number;
}

export function distanceBetween(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function polylineLength(points: readonly StrokePoint[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i += 1) {
    len += distanceBetween(points[i - 1], points[i]);
  }
  return len;
}

export function resamplePolyline(
  points: readonly StrokePoint[],
  targetCount: number = 16
): StrokePoint[] {
  const count = Math.max(2, Math.floor(targetCount));
  if (points.length === 0) return [];

  const total = polylineLength(points);
  if (points.length === 1 || total <= 0.001) {
    return Array.from({ length: count }, () => points[0]);
  }

  const cumulative: number[] = [0];
  for (let i = 1; i < points.length; i += 1) {
    cumulative.push(cumulative[i - 1] + distanceBetween(points[i - 1], points[i]));
  }

  const result: StrokePoint[] = [];
  let seg = 0;
  for (let i = 0; i < count; i += 1) {
    const target = (i / (count - 1)) * total;
    while (seg < cumulative.length - 2 && cumulative[seg + 1] < target) {
      seg += 1;
    }
    const segLen = Math.max(0.0001, cumulative[seg + 1] - cumulative[seg]);
    const t = Math.max(0, Math.min(1, (target - cumulative[seg]) / segLen));
    const p0 = points[seg];
    const p1 = points[seg + 1] ?? p0;
    result.push({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t });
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

export function chordAngleDeg(points: readonly StrokePoint[]): number {
  if (points.length < 2) return 0;
  const a = points[0];
  const b = points[points.length - 1];
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

export function angleDiffDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

export function meanDistance(
  a: readonly StrokePoint[],
  b: readonly StrokePoint[]
): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    sum += distanceBetween(a[i], b[i]);
  }
  return sum / a.length;
}

export function clientPointToSvgCoords(
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number,
  viewBoxSize: number = 109
): StrokePoint | null {
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  return {
    x: Math.max(0, Math.min(viewBoxSize, ((clientX - rect.left) / rect.width) * viewBoxSize)),
    y: Math.max(0, Math.min(viewBoxSize, ((clientY - rect.top) / rect.height) * viewBoxSize)),
  };
}

