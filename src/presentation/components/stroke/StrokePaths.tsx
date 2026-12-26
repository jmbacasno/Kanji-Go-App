import type { KanjiVGStroke } from '@/domain/entities/stroke';

export const STROKE_WIDTH = {
  base: 4.6,
  active: 4.8,
  ghost: 4.4,
  guide: 5,
  missed: 4.2,
} as const;

export const STROKE_PATH_PROPS = {
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

interface StrokePathsProps {
  paths: readonly Pick<KanjiVGStroke, 'id' | 'd'>[];
  keyPrefix: string;
  stroke: string;
  strokeWidth?: number;
  strokeOpacity?: number;
  strokeDasharray?: string;
  className?: string;
}

export function StrokePaths({
  paths,
  keyPrefix,
  stroke,
  strokeWidth = STROKE_WIDTH.base,
  strokeOpacity,
  strokeDasharray,
  className,
}: StrokePathsProps) {
  if (paths.length === 0) return null;

  return (
    <g
      {...STROKE_PATH_PROPS}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeOpacity={strokeOpacity}
      strokeDasharray={strokeDasharray}
      className={className}
    >
      {paths.map((item) => (
        <path key={`${keyPrefix}-${item.id}`} d={item.d} />
      ))}
    </g>
  );
}
