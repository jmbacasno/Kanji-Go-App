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

const STROKE_PAD_SIZE_CLASSES: Record<StrokePadSize, string> = {
  sm: 'max-w-[200px]',
  md: 'max-w-[300px]',
  lg: 'max-w-[400px]',
  full: 'max-w-none',
};

interface StrokePadFrameProps {
  svgRef?: RefObject<SVGSVGElement | null>;
  mode?: StrokePadMode;
  size?: StrokePadSize;
  ariaLabel: string;
  showGrid?: boolean;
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
  const mid = STROKE_VIEWBOX_SIZE / 2;
  const isDraw = mode === 'draw';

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
          'relative w-full aspect-square bg-[var(--stroke-surface)] border border-border rounded-xl overflow-hidden',
          isDraw && 'transition-colors hover:border-foreground/30',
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
          {showGrid && (
            <>
              <g
                stroke="var(--stroke-grid)"
                strokeWidth="0.6"
                strokeDasharray="2.5 2.5"
                fill="none"
              >
                <line x1={mid} y1="0" x2={mid} y2={STROKE_VIEWBOX_SIZE} />
                <line x1="0" y1={mid} x2={STROKE_VIEWBOX_SIZE} y2={mid} />
              </g>
              <g stroke="var(--stroke-grid-diag)" strokeWidth="0.45" fill="none">
                <line x1="0" y1="0" x2={STROKE_VIEWBOX_SIZE} y2={STROKE_VIEWBOX_SIZE} />
                <line x1={STROKE_VIEWBOX_SIZE} y1="0" x2="0" y2={STROKE_VIEWBOX_SIZE} />
              </g>
            </>
          )}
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
          '@container relative w-full aspect-square bg-[var(--stroke-surface)] border border-border rounded-xl flex flex-col items-center justify-center gap-2',
          canvasClassName
        )}
      >
        {character && (
          <span className="font-display text-[clamp(1.75rem,30cqw,4rem)] leading-none font-bold text-muted-foreground/30 animate-pulse select-none">
            {character}
          </span>
        )}
        <span className="text-xs text-muted-foreground text-center px-2">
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
          'relative w-full aspect-square bg-[var(--stroke-surface)] border border-border rounded-xl flex flex-col items-center justify-center gap-2.5 p-4 text-center',
          canvasClassName
        )}
      >
        <AlertCircle className="w-5 h-5 text-stroke-active" aria-hidden="true" />
        <p className="text-xs text-muted-foreground">{message}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onPress={onRetry}
          className="text-xs"
        >
          {retryLabel}
        </Button>
      </div>
    </div>
  );
}
