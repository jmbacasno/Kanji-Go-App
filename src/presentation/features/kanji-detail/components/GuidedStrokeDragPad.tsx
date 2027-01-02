import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import { StrokeArrowBadge } from '@/presentation/components/stroke/StrokeArrowBadge';
import {
  STROKE_VIEWBOX_SIZE,
  StrokePadError,
  StrokePadFrame,
  StrokePadLoading,
  type StrokePadSize,
} from '@/presentation/components/stroke/StrokePadFrame';
import {
  STROKE_PATH_PROPS,
  STROKE_WIDTH,
  StrokePaths,
} from '@/presentation/components/stroke/StrokePaths';
import { Button } from '@/presentation/components/ui/primitives';
import {
  clientPointToSvgCoords,
  distanceBetween,
  getAngleAtSampleIndex,
  type StrokePoint,
} from '@/presentation/utils/stroke/geometry';
import type { SampledStroke } from '@/presentation/utils/stroke/strokeMatcher';
import {
  pointsToSvgPath,
  sampleSvgPath,
} from '@/presentation/utils/stroke/svgPathSampler';
import {
  playCorrectSound,
  playStrokeMatchSound,
} from '@/presentation/hooks/soundEffects';
import { useUserQuery } from '@/presentation/hooks/useAppData';
import { useStrokes } from '@/presentation/hooks/useStrokes';

interface GuidedStrokeDragPadProps {
  character: string;
  showGrid?: boolean;
  size?: StrokePadSize;
  className?: string;
  canvasClassName?: string;
  onComplete?: (totalStrokes: number) => void;
}

interface InnerGuidedPadProps {
  character: string;
  strokeData: KanjiStrokeData;
  showGrid: boolean;
  size: StrokePadSize;
  className?: string;
  canvasClassName?: string;
  onComplete?: (totalStrokes: number) => void;
}

function InnerGuidedPad({
  character,
  strokeData,
  showGrid,
  size,
  className,
  canvasClassName,
  onComplete,
}: InnerGuidedPadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { user } = useUserQuery();
  const soundEnabled = user.soundEnabled ?? true;
  const [completedStrokes, setCompletedStrokes] = useState<number>(0);
  const [sampleIndex, setSampleIndex] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const sampledStrokes = useMemo<SampledStroke[]>(() => {
    return strokeData.paths
      .map((p) => sampleSvgPath(p.d, 36))
      .filter((s): s is SampledStroke => Boolean(s));
  }, [strokeData]);

  const totalStrokes = sampledStrokes.length;
  const isAllDone = completedStrokes >= totalStrokes && totalStrokes > 0;
  const activeStroke = !isAllDone ? sampledStrokes[completedStrokes] : null;

  const toSvgCoords = (e: ReactPointerEvent<SVGSVGElement>): StrokePoint | null =>
    clientPointToSvgCoords(svgRef.current, e.clientX, e.clientY, STROKE_VIEWBOX_SIZE);

  const advanceAlongStroke = (pointer: StrokePoint) => {
    if (!activeStroke) return;
    const pts = activeStroke.points;
    const maxLookahead = Math.min(pts.length - 1, sampleIndex + 8);
    const minSearch = Math.max(0, sampleIndex);

    let bestIdx = sampleIndex;
    let bestDist = Infinity;

    for (let i = minSearch; i <= maxLookahead; i += 1) {
      const d = distanceBetween(pointer, pts[i]);
      if (d <= 26 && d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }

    if (bestIdx > sampleIndex) {
      if (bestIdx >= pts.length - 2) {
        const nextCompleted = completedStrokes + 1;
        setCompletedStrokes(nextCompleted);
        setSampleIndex(0);
        setIsDragging(false);
        if (nextCompleted >= totalStrokes) {
          playCorrectSound(soundEnabled);
          onComplete?.(totalStrokes);
        } else {
          playStrokeMatchSound(soundEnabled);
        }
      } else {
        setSampleIndex(bestIdx);
      }
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!activeStroke) return;
    const pt = toSvgCoords(e);
    if (!pt) return;
    const handlePt = activeStroke.points[sampleIndex];
    if (distanceBetween(pt, handlePt) <= 26) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDragging(true);
      advanceAlongStroke(pt);
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!isDragging || !activeStroke) return;
    const pt = toSvgCoords(e);
    if (!pt) return;
    advanceAlongStroke(pt);
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const handleReset = () => {
    setCompletedStrokes(0);
    setSampleIndex(0);
    setIsDragging(false);
  };

  const handlePos = activeStroke?.points[sampleIndex] ?? null;
  const handleAngle = activeStroke
    ? getAngleAtSampleIndex(activeStroke.points, sampleIndex)
    : 0;
  const partialTrailPath = activeStroke
    ? pointsToSvgPath(activeStroke.points.slice(0, sampleIndex + 1))
    : '';

  const footer = (
    <div className="flex items-center justify-between gap-2 w-full">
      <div className="text-sm text-on-surface-subtle">
        {isAllDone ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-success">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>All {totalStrokes} strokes traced!</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 flex-wrap">
            <span>Drag arrow along stroke {completedStrokes + 1}</span>
            <span className="font-mono tabular-nums text-on-surface-subtle/80">
              ({completedStrokes}/{totalStrokes})
            </span>
          </span>
        )}
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onPress={handleReset}
        className="text-sm shrink-0"
      >
        <RotateCcw className="size-3.5" aria-hidden="true" />
        <span>Restart</span>
      </Button>
    </div>
  );

  return (
    <StrokePadFrame
      svgRef={svgRef}
      mode="draw"
      size={size}
      ariaLabel={`Guided stroke drag pad for ${character}`}
      showGrid={showGrid}
      className={className}
      canvasClassName={canvasClassName}
      svgClassName="cursor-grab active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      footer={footer}
    >
      <StrokePaths
        paths={strokeData.paths}
        keyPrefix="guided-ghost"
        stroke="color-mix(in oklch, var(--on-surface) 16%, transparent)"
        strokeWidth={STROKE_WIDTH.ghost}
      />

      <StrokePaths
        paths={strokeData.paths.slice(0, completedStrokes)}
        keyPrefix="guided-done"
        stroke="var(--on-surface)"
        strokeWidth={STROKE_WIDTH.base}
      />

      {!isAllDone && strokeData.paths[completedStrokes] && (
        <>
          <path
            d={strokeData.paths[completedStrokes].d}
            {...STROKE_PATH_PROPS}
            stroke="var(--info)"
            strokeOpacity="0.4"
            strokeWidth={STROKE_WIDTH.guide}
            strokeDasharray="2.2 2.2"
          />
          {sampleIndex > 0 && (
            <path
              d={partialTrailPath}
              {...STROKE_PATH_PROPS}
              stroke="var(--danger)"
              strokeWidth={STROKE_WIDTH.active}
            />
          )}
        </>
      )}

      {strokeData.nums.length > 0 && (
        <g className="font-mono select-none pointer-events-none">
          {strokeData.nums.map((num, idx) => (
            <text
              key={`guided-num-${strokeData.code}-${num.n}`}
              x={num.x}
              y={num.y}
              fontSize="6"
              fontWeight={idx === completedStrokes ? '700' : '500'}
              fill={
                idx < completedStrokes
                  ? 'var(--success)'
                  : idx === completedStrokes
                    ? 'var(--danger)'
                    : 'var(--on-surface-subtle)'
              }
            >
              {num.n}
            </text>
          ))}
        </g>
      )}

      {handlePos && !isAllDone && (
        <StrokeArrowBadge
          x={handlePos.x}
          y={handlePos.y}
          angle={handleAngle}
          color="var(--danger)"
          radius={5.6}
        />
      )}
    </StrokePadFrame>
  );
}

export function GuidedStrokeDragPad({
  character,
  showGrid = true,
  size = 'md',
  className,
  canvasClassName,
  onComplete,
}: GuidedStrokeDragPadProps) {
  const { data: strokeData, isPending, isError, refetch } = useStrokes(character);

  if (isPending) {
    return (
      <StrokePadLoading
        character={character}
        message="Loading guided strokes..."
        size={size}
        className={className}
        canvasClassName={canvasClassName}
      />
    );
  }

  if (isError || !strokeData) {
    return (
      <StrokePadError
        message={`Stroke guide unavailable for ${character}.`}
        onRetry={() => void refetch()}
        size={size}
        className={className}
        canvasClassName={canvasClassName}
      />
    );
  }

  return (
    <InnerGuidedPad
      key={`guided-${character}-${strokeData.code}`}
      character={character}
      strokeData={strokeData}
      showGrid={showGrid}
      size={size}
      className={className}
      canvasClassName={canvasClassName}
      onComplete={onComplete}
    />
  );
}
