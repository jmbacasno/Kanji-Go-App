import { useId } from 'react';

interface StrokeArrowBadgeProps {
  x: number;
  y: number;
  angle: number;
  color?: string;
  radius?: number;
}

export function StrokeArrowBadge({
  x,
  y,
  angle,
  color = 'var(--stroke-active)',
  radius = 5.5,
}: StrokeArrowBadgeProps) {
  const rawId = useId();
  const filterId = `stroke-guide-shadow-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <g className="pointer-events-none">
      <defs>
        <filter
          id={filterId}
          x="-60%"
          y="-60%"
          width="220%"
          height="220%"
        >
          <feDropShadow
            dx="0"
            dy="0.9"
            stdDeviation="0.95"
            floodColor="var(--stroke-shadow)"
            floodOpacity="1"
          />
        </filter>
      </defs>

      <g
        transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)})`}
        filter={`url(#${filterId})`}
      >
        <g transform={`rotate(${angle.toFixed(1)})`}>
          <circle r={radius} fill={color} />
          <path
            d="M -2.2 0 L 2.1 0 M 0.3 -2.0 L 2.3 0 L 0.3 2.0"
            fill="none"
            stroke="var(--stroke-badge-fg)"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </g>
  );
}
