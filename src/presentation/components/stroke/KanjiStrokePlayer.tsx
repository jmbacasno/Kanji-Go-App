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

const STROKE_DURATION_MS = 620;
type PlayMode = 'idle' | 'all' | 'single' | 'reverse' | 'reset';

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
  const [playMode, setPlayMode] = useState<PlayMode>(() =>
    shouldAutoPlay ? 'all' : 'idle'
  );
  const isPlaying = playMode !== 'idle';
  const [showNumbers, setShowNumbers] = useState<boolean>(true);

  useEffect(() => {
    if (playMode === 'idle' || totalStrokes === 0) return;

    let rafId = 0;
    let lastTime = performance.now();
    const baseMs = STROKE_DURATION_MS;

    const tick = (now: number) => {
      if (playMode === 'reset') {
        const dt = now - lastTime;
        lastTime = now;
        const nextProgress = progressRef.current - dt / baseMs;

        if (nextProgress <= 0) {
          progressRef.current = 0;
          setRevealedCount(0);
          setActiveStrokeProgress(0);
          setPlayMode('idle');
          return;
        }

        progressRef.current = nextProgress;
        setActiveStrokeProgress(nextProgress);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (playMode === 'reverse') {
        const dt = now - lastTime;
        lastTime = now;
        const nextProgress = progressRef.current - dt / baseMs;

        if (nextProgress <= 0) {
          progressRef.current = 0;
          setActiveStrokeProgress(0);
          setPlayMode('idle');
          return;
        }

        progressRef.current = nextProgress;
        setActiveStrokeProgress(nextProgress);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (revealedCount >= totalStrokes) {
        setPlayMode('idle');
        return;
      }

      const dt = now - lastTime;
      lastTime = now;
      const nextProgress = progressRef.current + dt / baseMs;

      if (nextProgress >= 1) {
        const nextCount = revealedCount + 1;
        if (playMode === 'single' || nextCount >= totalStrokes) {
          progressRef.current = 1;
          setRevealedCount(Math.min(totalStrokes, nextCount));
          setActiveStrokeProgress(1);
          setPlayMode('idle');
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
  }, [playMode, revealedCount, totalStrokes]);

  const animateSingleStroke = (strokeIdx: number) => {
    const clampedIdx = Math.max(0, Math.min(totalStrokes - 1, strokeIdx));
    if (prefersReducedMotion()) {
      progressRef.current = 1;
      setPlayMode('idle');
      setRevealedCount(clampedIdx + 1);
      setActiveStrokeProgress(1);
      return;
    }
    progressRef.current = 0;
    setRevealedCount(clampedIdx);
    setActiveStrokeProgress(0);
    setPlayMode('single');
  };

  const displayedStep = Math.min(
    totalStrokes,
    (playMode === 'all' || playMode === 'single') && revealedCount < totalStrokes
      ? revealedCount + 1
      : revealedCount
  );

  const handleTogglePlay = () => {
    if (playMode === 'reset') {
      progressRef.current = 0;
      setRevealedCount(0);
      setActiveStrokeProgress(0);
      setPlayMode('idle');
      return;
    }
    if (playMode !== 'idle') {
      setPlayMode('idle');
      return;
    }
    if (revealedCount >= totalStrokes) {
      progressRef.current = 0;
      setRevealedCount(0);
      setActiveStrokeProgress(0);
      setPlayMode('all');
      return;
    }
    if (activeStrokeProgress >= 1) {
      progressRef.current = 0;
      setActiveStrokeProgress(0);
    }
    setPlayMode('all');
  };

  const handleReplay = () => {
    const visibleCount = Math.min(
      totalStrokes,
      playMode === 'all' || playMode === 'single' || playMode === 'reverse'
        ? revealedCount + (progressRef.current > 0 ? 1 : 0)
        : revealedCount
    );

    if (visibleCount <= 0 || prefersReducedMotion()) {
      progressRef.current = 0;
      setRevealedCount(0);
      setActiveStrokeProgress(0);
      setPlayMode('idle');
      return;
    }

    progressRef.current = 1;
    setRevealedCount(visibleCount);
    setActiveStrokeProgress(1);
    setPlayMode('reset');
  };

  const handleStepBack = () => {
    if (playMode === 'reset') return;
    if (playMode === 'all' || playMode === 'single') {
      if (prefersReducedMotion()) {
        progressRef.current = 0;
        setPlayMode('idle');
        setActiveStrokeProgress(0);
        return;
      }
      setPlayMode('reverse');
      return;
    }

    if (revealedCount <= 0) return;

    const targetIdx = revealedCount - 1;
    if (prefersReducedMotion()) {
      progressRef.current = 0;
      setPlayMode('idle');
      setRevealedCount(targetIdx);
      setActiveStrokeProgress(0);
      return;
    }
    progressRef.current = 1;
    setRevealedCount(targetIdx);
    setActiveStrokeProgress(1);
    setPlayMode('reverse');
  };

  const handleStepForward = () => {
    if (playMode === 'reset') return;
    if (playMode === 'reverse') {
      if (prefersReducedMotion()) {
        progressRef.current = 1;
        setPlayMode('idle');
        setRevealedCount((prev) => Math.min(totalStrokes, prev + 1));
        setActiveStrokeProgress(1);
        return;
      }
      setPlayMode('single');
      return;
    }

    const nextStep = displayedStep + 1;
    if (nextStep > totalStrokes) return;
    animateSingleStroke(nextStep - 1);
  };

  const handleSelectStroke = (strokeIdx: number) => {
    if (playMode === 'reset') return;
    animateSingleStroke(strokeIdx);
  };

  const controls = (
    <div className="flex flex-nowrap items-center justify-center gap-1.5 w-full">
      <Button
        type="button"
        variant="outline"
        size="icon"
        onPress={handleReplay}
        isDisabled={displayedStep <= 0 || playMode === 'reset'}
        aria-label="Reset strokes"
      >
        <RotateCcw className="size-3.5" />
      </Button>

      <Button
        type="button"
        variant="outline"
        size="icon"
        onPress={handleStepBack}
        isDisabled={displayedStep <= 0 || playMode === 'reset'}
        aria-label="Previous stroke"
      >
        <ChevronLeft className="size-4" />
      </Button>

      <Button
        type="button"
        onPress={handleTogglePlay}
        aria-label={
          isPlaying
            ? 'Pause stroke animation'
            : revealedCount >= totalStrokes
              ? 'Replay stroke animation'
              : 'Play stroke animation'
        }
        className="flex-1 h-9 px-4"
      >
        {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
      </Button>

      <Button
        type="button"
        variant="outline"
        size="icon"
        onPress={handleStepForward}
        isDisabled={displayedStep >= totalStrokes || playMode === 'reset'}
        aria-label="Next stroke"
      >
        <ChevronRight className="size-4" />
      </Button>

      {!compact && strokeData.nums.length > 0 && (
        <Button
          type="button"
          size="icon"
          variant={showNumbers ? 'secondary' : 'outline'}
          onPress={() => setShowNumbers((v) => !v)}
          aria-pressed={showNumbers}
          aria-label="Toggle stroke numbers"
          className={
            showNumbers
              ? 'border border-info/40 text-info'
              : 'text-on-surface-subtle'
          }
        >
          <Hash className="size-4" />
        </Button>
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
        stroke="color-mix(in oklch, var(--on-surface) 16%, transparent)"
        strokeWidth={STROKE_WIDTH.ghost}
      />

      <g {...STROKE_PATH_PROPS}>
        {strokeData.paths.map((stroke, idx) => {
          const isResetting = playMode === 'reset' && idx < revealedCount;
          const isCompleted = playMode !== 'reset' && idx < revealedCount;
          const isActive =
            isResetting ||
            (playMode !== 'reset' && idx === revealedCount && isPlaying);

          const strokeColor = isActive
            ? 'var(--danger)'
            : 'var(--on-surface)';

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
              strokeWidth={isActive ? STROKE_WIDTH.active : STROKE_WIDTH.ghost}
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
              playMode === 'reset'
                ? idx < revealedCount
                : isPlaying && idx === revealedCount;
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
                    ? 'var(--danger)'
                    : isShown
                      ? 'var(--info)'
                      : 'var(--on-surface-subtle)'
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
