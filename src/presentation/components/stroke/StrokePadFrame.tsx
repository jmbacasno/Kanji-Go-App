import type {
  PointerEvent as ReactPointerEvent,
  ReactNode,
  RefObject,
} from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';

export const STROKE_VIEWBOX_SIZE = 109;

export type StrokePadMode = 'read' | 'draw';
export type StrokePadSize = 'sm' | 'md' | 'lg' | 'full';
export type StrokePadGridStyle = 'crosshair' | 'dotted' | 'line' | 'blank';

const STROKE_PAD_SIZE_CLASSES: Record<StrokePadSize, string> = {
  sm: 'max-w-[200px]',
  md: 'max-w-[300px]',
  lg: 'max-w-[400px]',
  full: 'max-w-none',
};

const GRID_SCALE = STROKE_VIEWBOX_SIZE / 100;
const GUIDE_STROKE_W = 0.45 * GRID_SCALE;
const DOT_RADIUS = 0.45 * GRID_SCALE;

// Finer PDF-style guide geometry (scaled from 0..100 to 0..109)
const CROSS_DASH_SEGMENTS: ReadonlyArray<readonly [number, number]> = Array.from(
  { length: 14 },
  (_, i) => {
    const from = 3 + i * 3.5;
    return [from, Math.min(from + 2, 50)] as const;
  }
);

const DOT_OFFSETS: ReadonlyArray<number> = Array.from(
  { length: 19 },
  (_, i) => (i + 1) * 2.5
);

function StrokePadGrid({ gridStyle }: { gridStyle: StrokePadGridStyle }) {
  if (gridStyle === 'blank') return null;

  const mid = STROKE_VIEWBOX_SIZE / 2;

  if (gridStyle === 'line') {
    return (
      <g stroke="color-mix(in oklch, var(--on-surface) 14%, transparent)" strokeWidth={GUIDE_STROKE_W} fill="none">
        <line x1={mid} y1={0} x2={mid} y2={STROKE_VIEWBOX_SIZE} />
        <line x1={0} y1={mid} x2={STROKE_VIEWBOX_SIZE} y2={mid} />
      </g>
    );
  }

  if (gridStyle === 'dotted') {
    return (
      <g fill="color-mix(in oklch, var(--on-surface) 14%, transparent)">
        <circle cx={mid} cy={mid} r={DOT_RADIUS} />
        {DOT_OFFSETS.map((offset) => {
          const d = offset * GRID_SCALE;
          return (
            <g key={`dot-${offset}`}>
              <circle cx={mid} cy={mid - d} r={DOT_RADIUS} />
              <circle cx={mid} cy={mid + d} r={DOT_RADIUS} />
              <circle cx={mid - d} cy={mid} r={DOT_RADIUS} />
              <circle cx={mid + d} cy={mid} r={DOT_RADIUS} />
            </g>
          );
        })}
      </g>
    );
  }

  const crossHalf = 1.4 * GRID_SCALE;
  return (
    <g stroke="color-mix(in oklch, var(--on-surface) 14%, transparent)" strokeWidth={GUIDE_STROKE_W} fill="none">
      <line x1={mid - crossHalf} y1={mid} x2={mid + crossHalf} y2={mid} />
      <line x1={mid} y1={mid - crossHalf} x2={mid} y2={mid + crossHalf} />
      {CROSS_DASH_SEGMENTS.map(([from, to]) => {
        const a = from * GRID_SCALE;
        const b = to * GRID_SCALE;
        return (
          <g key={`seg-${from}`}>
            <line x1={mid} y1={mid - a} x2={mid} y2={mid - b} />
            <line x1={mid} y1={mid + a} x2={mid} y2={mid + b} />
            <line x1={mid - a} y1={mid} x2={mid - b} y2={mid} />
            <line x1={mid + a} y1={mid} x2={mid + b} y2={mid} />
          </g>
        );
      })}
    </g>
  );
}

interface StrokePadFrameProps {
  svgRef?: RefObject<SVGSVGElement | null>;
  mode?: StrokePadMode;
  size?: StrokePadSize;
  ariaLabel: string;
  showGrid?: boolean;
  gridStyle?: StrokePadGridStyle;
  className?: string;
  canvasClassName?: string;
  svgClassName?: string;
  onPointerDown?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerCancel?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  footer?: ReactNode;
  children: ReactNode;
}

export function StrokePadFrame({
  svgRef,
  mode = 'read',
  size = 'md',
  ariaLabel,
  showGrid = true,
  gridStyle = 'crosshair',
  className,
  canvasClassName,
  svgClassName,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  footer,
  children,
}: StrokePadFrameProps) {
  const isDraw = mode === 'draw';
  const resolvedGridStyle: StrokePadGridStyle = showGrid ? gridStyle : 'blank';

  return (
    <div
      className={cn(
        'flex flex-col items-stretch gap-3 mx-auto w-full',
        STROKE_PAD_SIZE_CLASSES[size],
        className
      )}
    >
      <div
        data-mode={mode}
        className={cn(
          'relative w-full aspect-square bg-surface border border-outline-subtle rounded-xl overflow-hidden',
          isDraw && 'transition-colors hover:border-on-surface/30',
          canvasClassName
        )}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${STROKE_VIEWBOX_SIZE} ${STROKE_VIEWBOX_SIZE}`}
          onPointerDown={isDraw ? onPointerDown : undefined}
          onPointerMove={isDraw ? onPointerMove : undefined}
          onPointerUp={isDraw ? onPointerUp : undefined}
          onPointerCancel={isDraw ? onPointerCancel : undefined}
          className={cn(
            'w-full h-full select-none',
            isDraw && 'touch-none cursor-crosshair',
            svgClassName
          )}
          role="img"
          aria-label={ariaLabel}
        >
          <StrokePadGrid gridStyle={resolvedGridStyle} />
          {children}
        </svg>
      </div>

      {footer}
    </div>
  );
}

interface StrokePadLoadingProps {
  message: string;
  character?: string;
  size?: StrokePadSize;
  className?: string;
  canvasClassName?: string;
}

export function StrokePadLoading({
  message,
  character,
  size = 'md',
  className,
  canvasClassName,
}: StrokePadLoadingProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-stretch gap-3 mx-auto w-full',
        STROKE_PAD_SIZE_CLASSES[size],
        className
      )}
    >
      <div
        className={cn(
          '@container relative w-full aspect-square bg-surface border border-outline-subtle rounded-xl flex flex-col items-center justify-center gap-2',
          canvasClassName
        )}
      >
        {character && (
          <span className="font-display text-[clamp(1.75rem,30cqw,4rem)] leading-none font-bold text-on-surface-subtle/30 animate-pulse select-none">
            {character}
          </span>
        )}
        <span className="text-sm text-on-surface-subtle text-center px-2">
          {message}
        </span>
      </div>
    </div>
  );
}

interface StrokePadErrorProps {
  message: string;
  onRetry: () => void;
  retryLabel?: string;
  size?: StrokePadSize;
  className?: string;
  canvasClassName?: string;
}

export function StrokePadError({
  message,
  onRetry,
  retryLabel = 'Retry',
  size = 'md',
  className,
  canvasClassName,
}: StrokePadErrorProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-stretch gap-3 mx-auto w-full',
        STROKE_PAD_SIZE_CLASSES[size],
        className
      )}
    >
      <div
        className={cn(
          'relative w-full aspect-square bg-surface border border-outline-subtle rounded-xl flex flex-col items-center justify-center gap-2.5 p-4 text-center',
          canvasClassName
        )}
      >
        <AlertCircle className="w-5 h-5 text-danger" aria-hidden="true" />
        <p className="text-sm text-on-surface-subtle">{message}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onPress={onRetry}
          className="text-sm"
        >
          {retryLabel}
        </Button>
      </div>
    </div>
  );
}
