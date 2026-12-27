import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Hash,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import {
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
import { useStrokes } from '@/presentation/hooks/useStrokes';

interface KanjiStrokePlayerProps {
  character: string;
  autoPlay?: boolean;
  compact?: boolean;
  showGrid?: boolean;
  size?: StrokePadSize;
  className?: string;
  canvasClassName?: string;
}

interface StrokePlayerCanvasProps {
  character: string;
  strokeData: KanjiStrokeData;
  autoPlay: boolean;
  compact: boolean;
  showGrid: boolean;
  size: StrokePadSize;
  className: string;
  canvasClassName?: string;
}

const SPEED_OPTIONS = [0.75, 1, 1.5] as const;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function StrokePlayerCanvas({
  character,
  strokeData,
  autoPlay,
  compact,
  showGrid,
  size,
  className,
  canvasClassName,
}: StrokePlayerCanvasProps) {
  const shouldAutoPlay = autoPlay && !prefersReducedMotion();
  const totalStrokes = strokeData.paths.length;

  const [revealedCount, setRevealedCount] = useState<number>(() =>
    shouldAutoPlay ? 0 : totalStrokes
  );
  const [activeStrokeProgress, setActiveStrokeProgress] = useState<number>(() =>
    shouldAutoPlay ? 0 : 1
  );
  const progressRef = useRef<number>(shouldAutoPlay ? 0 : 1);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => shouldAutoPlay);
  const [showNumbers, setShowNumbers] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);

  useEffect(() => {
    if (!isPlaying || totalStrokes === 0) return;

    let rafId = 0;
    let lastTime = performance.now();
    const baseMs = 620 / speed;

    const tick = (now: number) => {
      if (revealedCount >= totalStrokes) {
        setIsPlaying(false);
        return;
      }

      const dt = now - lastTime;
      lastTime = now;
      const nextProgress = progressRef.current + dt / baseMs;

      if (nextProgress >= 1) {
        const nextCount = revealedCount + 1;
        if (nextCount >= totalStrokes) {
          progressRef.current = 1;
          setRevealedCount(totalStrokes);
          setActiveStrokeProgress(1);
          setIsPlaying(false);
          return;
        }
        progressRef.current = 0;
        setRevealedCount(nextCount);
        setActiveStrokeProgress(0);
        return;
      }

      progressRef.current = nextProgress;
      setActiveStrokeProgress(nextProgress);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, revealedCount, totalStrokes, speed]);

  const handleTogglePlay = () => {
    if (revealedCount >= totalStrokes) {
      progressRef.current = 0;
      setRevealedCount(0);
      setActiveStrokeProgress(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleReplay = () => {
    progressRef.current = 0;
    setRevealedCount(0);
    setActiveStrokeProgress(0);
    setIsPlaying(true);
  };

  const handleStepBack = () => {
    progressRef.current = 0;
    setIsPlaying(false);
    setActiveStrokeProgress(0);
    setRevealedCount((prev) => Math.max(0, prev - 1));
  };

  const handleStepForward = () => {
    progressRef.current = 0;
    setIsPlaying(false);
    setActiveStrokeProgress(0);
    setRevealedCount((prev) => Math.min(totalStrokes, prev + 1));
  };

  const handleSelectStroke = (strokeIdx: number) => {
    progressRef.current = 0;
    setIsPlaying(false);
    setRevealedCount(strokeIdx + 1);
    setActiveStrokeProgress(0);
  };

  const displayedStep = Math.min(
    totalStrokes,
    isPlaying && revealedCount < totalStrokes ? revealedCount + 1 : revealedCount
  );

  const controls = (
    <div className="flex flex-col gap-2 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon-lg"
            onPress={handleTogglePlay}
            aria-label={
              isPlaying
                ? 'Pause stroke animation'
                : revealedCount >= totalStrokes
                  ? 'Replay stroke animation'
                  : 'Play stroke animation'
            }
          >
            {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            onPress={handleStepBack}
            isDisabled={revealedCount <= 0}
            aria-label="Previous stroke"
          >
            <ChevronLeft className="size-4" />
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            onPress={handleStepForward}
            isDisabled={revealedCount >= totalStrokes}
            aria-label="Next stroke"
          >
            <ChevronRight className="size-4" />
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            onPress={handleReplay}
            aria-label="Restart animation"
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>

        <span
          className="font-mono text-xs tabular-nums text-muted-foreground shrink-0"
          aria-live="polite"
          aria-label={`Stroke ${displayedStep} of ${totalStrokes}`}
        >
          {displayedStep} / {totalStrokes}
        </span>
      </div>

      {!compact && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {strokeData.nums.length > 0 && (
              <Button
                type="button"
                size="icon"
                variant={showNumbers ? 'secondary' : 'outline'}
                onPress={() => setShowNumbers((v) => !v)}
                aria-pressed={showNumbers}
                aria-label="Toggle stroke numbers"
                className={
                  showNumbers
                    ? 'border border-stroke-hint/40 text-stroke-hint'
                    : 'text-muted-foreground'
                }
              >
                <Hash className="size-4" />
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              onPress={() => {
                const idx = SPEED_OPTIONS.indexOf(speed as (typeof SPEED_OPTIONS)[number]);
                setSpeed(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
              }}
              aria-label="Change animation speed"
              className="h-9 px-2.5 font-mono text-xs tabular-nums"
            >
              {speed}x
            </Button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <StrokePadFrame
      mode="read"
      size={size}
      ariaLabel={`Stroke order diagram for ${character}, ${totalStrokes} strokes`}
      showGrid={showGrid}
      className={className}
      canvasClassName={canvasClassName}
      footer={controls}
    >
      <StrokePaths
        paths={strokeData.paths}
        keyPrefix="ghost"
        stroke="var(--stroke-ghost)"
        strokeWidth={STROKE_WIDTH.ghost}
      />

      <g {...STROKE_PATH_PROPS}>
        {strokeData.paths.map((stroke, idx) => {
          const isCompleted = idx < revealedCount;
          const isActive = idx === revealedCount && isPlaying;
          const isJustStepped =
            idx === revealedCount - 1 && !isPlaying && revealedCount < totalStrokes;

          const strokeColor =
            isActive || isJustStepped
              ? 'var(--stroke-active)'
              : 'var(--stroke-ink)';

          let dashOffset = 100;
          if (isCompleted) {
            dashOffset = 0;
          } else if (isActive) {
            dashOffset = 100 * (1 - activeStrokeProgress);
          }

          const isVisible = isCompleted || (isActive && activeStrokeProgress > 0);

          return (
            <path
              key={stroke.id}
              d={stroke.d}
              pathLength={100}
              stroke={strokeColor}
              strokeWidth={isActive || isJustStepped ? STROKE_WIDTH.active : STROKE_WIDTH.ghost}
              strokeDasharray="100 150"
              strokeDashoffset={dashOffset}
              onClick={() => handleSelectStroke(idx)}
              className="cursor-pointer transition-colors duration-150"
              style={{
                opacity: isVisible ? 1 : 0,
              }}
            />
          );
        })}
      </g>

      {showNumbers && strokeData.nums.length > 0 && (
        <g className="font-mono select-none">
          {strokeData.nums.map((num, idx) => {
            const isActiveNum =
              (isPlaying && idx === revealedCount) ||
              (!isPlaying && revealedCount < totalStrokes && idx === revealedCount - 1);
            const isShown = idx <= revealedCount;

            return (
              <text
                key={`num-${strokeData.code}-${num.n}`}
                x={num.x}
                y={num.y}
                fontSize="6.5"
                fontWeight={isActiveNum ? '700' : '500'}
                fill={
                  isActiveNum
                    ? 'var(--stroke-active)'
                    : isShown
                      ? 'var(--stroke-hint)'
                      : 'var(--stroke-muted)'
                }
                onClick={() => handleSelectStroke(idx)}
                className="cursor-pointer"
              >
                {num.n}
              </text>
            );
          })}
        </g>
      )}
    </StrokePadFrame>
  );
}

export function KanjiStrokePlayer({
  character,
  autoPlay = true,
  compact = false,
  showGrid = true,
  size = 'md',
  className = '',
  canvasClassName,
}: KanjiStrokePlayerProps) {
  const { data: strokeData, isPending, isError, refetch } = useStrokes(character);

  if (isPending) {
    return (
      <StrokePadLoading
        character={character}
        message="Loading KanjiVG strokes..."
        size={size}
        className={className}
        canvasClassName={canvasClassName}
      />
    );
  }

  if (isError || !strokeData) {
    return (
      <StrokePadError
        message={`Stroke order unavailable for ${character}.`}
        retryLabel="Retry Fetch"
        onRetry={() => void refetch()}
        size={size}
        className={className}
        canvasClassName={canvasClassName}
      />
    );
  }

  return (
    <StrokePlayerCanvas
      key={`${character}-${strokeData.code}`}
      character={character}
      strokeData={strokeData}
      autoPlay={autoPlay}
      compact={compact}
      showGrid={showGrid}
      size={size}
      className={className}
      canvasClassName={canvasClassName}
    />
  );
}
