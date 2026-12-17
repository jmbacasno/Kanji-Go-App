import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Hash,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import { useStrokes } from '@/presentation/hooks/useStrokes';

interface KanjiStrokePlayerProps {
  character: string;
  autoPlay?: boolean;
  compact?: boolean;
  className?: string;
}

interface StrokePlayerCanvasProps {
  character: string;
  strokeData: KanjiStrokeData;
  autoPlay: boolean;
  compact: boolean;
  className: string;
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
  className,
}: StrokePlayerCanvasProps) {
  const shouldAutoPlay = autoPlay && !prefersReducedMotion();
  const totalStrokes = strokeData.paths.length;

  const [revealedCount, setRevealedCount] = useState<number>(() =>
    shouldAutoPlay ? 0 : totalStrokes
  );
  const [activeStrokeProgress, setActiveStrokeProgress] = useState<number>(() =>
    shouldAutoPlay ? 0 : 1
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(() => shouldAutoPlay);
  const [showNumbers, setShowNumbers] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);

  useEffect(() => {
    if (!isPlaying || totalStrokes === 0) return;

    let rafId = 0;
    let lastTime = performance.now();
    const baseMs = 620 / speed;
    let progress = activeStrokeProgress;

    const tick = (now: number) => {
      if (revealedCount >= totalStrokes) {
        setIsPlaying(false);
        return;
      }

      const dt = now - lastTime;
      lastTime = now;
      progress += dt / baseMs;

      if (progress >= 1) {
        const nextCount = revealedCount + 1;
        if (nextCount >= totalStrokes) {
          setRevealedCount(totalStrokes);
          setActiveStrokeProgress(1);
          setIsPlaying(false);
          return;
        }
        setRevealedCount(nextCount);
        setActiveStrokeProgress(0);
        return;
      }

      setActiveStrokeProgress(progress);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, revealedCount, activeStrokeProgress, totalStrokes, speed]);

  const handleTogglePlay = () => {
    if (revealedCount >= totalStrokes) {
      setRevealedCount(0);
      setActiveStrokeProgress(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleReplay = () => {
    setRevealedCount(0);
    setActiveStrokeProgress(0);
    setIsPlaying(true);
  };

  const handleStepBack = () => {
    setIsPlaying(false);
    setActiveStrokeProgress(1);
    setRevealedCount((prev) => Math.max(0, prev - 1));
  };

  const handleStepForward = () => {
    setIsPlaying(false);
    setActiveStrokeProgress(1);
    setRevealedCount((prev) => Math.min(totalStrokes, prev + 1));
  };

  const handleSelectStroke = (strokeIdx: number) => {
    setIsPlaying(false);
    setRevealedCount(strokeIdx + 1);
    setActiveStrokeProgress(1);
  };

  const displayedStep = Math.min(
    totalStrokes,
    isPlaying && revealedCount < totalStrokes ? revealedCount + 1 : revealedCount
  );

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <div className="relative mx-auto w-full max-w-[300px] aspect-square bg-white border border-[#D8D2C5] dark:border-[#2C2A25] rounded-xl overflow-hidden">
        <svg
          viewBox="0 0 109 109"
          className="w-full h-full select-none"
          role="img"
          aria-label={`Stroke order diagram for ${character}, ${totalStrokes} strokes`}
        >
          <g stroke="#EAE5DB" strokeWidth="0.6" strokeDasharray="2.5 2.5" fill="none">
            <line x1="54.5" y1="0" x2="54.5" y2="109" />
            <line x1="0" y1="54.5" x2="109" y2="54.5" />
          </g>
          <g stroke="#F1EDE4" strokeWidth="0.45" fill="none">
            <line x1="0" y1="0" x2="109" y2="109" />
            <line x1="109" y1="0" x2="0" y2="109" />
          </g>

          <g
            fill="none"
            stroke="#E5E0D5"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {strokeData.paths.map((stroke) => (
              <path key={`ghost-${stroke.id}`} d={stroke.d} />
            ))}
          </g>

          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {strokeData.paths.map((stroke, idx) => {
              const isCompleted = idx < revealedCount;
              const isActive = idx === revealedCount && isPlaying;
              const isJustStepped = idx === revealedCount - 1 && !isPlaying;

              let strokeColor = '#1C1B19';
              if (isActive || isJustStepped) {
                strokeColor = '#C83E3B';
              }

              let dashOffset = 100;
              if (isCompleted) {
                dashOffset = 0;
              } else if (isActive) {
                dashOffset = 100 * (1 - activeStrokeProgress);
              }

              return (
                <path
                  key={stroke.id}
                  d={stroke.d}
                  pathLength={100}
                  stroke={strokeColor}
                  strokeWidth={isActive || isJustStepped ? '4.8' : '4.2'}
                  strokeDasharray={100}
                  strokeDashoffset={dashOffset}
                  onClick={() => handleSelectStroke(idx)}
                  className="cursor-pointer transition-colors duration-150"
                  style={{
                    opacity: isCompleted || isActive ? 1 : 0,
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
                  (!isPlaying && idx === revealedCount - 1);
                const isShown = idx <= revealedCount;

                return (
                  <text
                    key={`num-${strokeData.code}-${num.n}`}
                    x={num.x}
                    y={num.y}
                    fontSize="6.5"
                    fontWeight={isActiveNum ? '700' : '500'}
                    fill={isActiveNum ? '#C83E3B' : isShown ? '#2B4C7E' : '#9C968B'}
                    onClick={() => handleSelectStroke(idx)}
                    className="cursor-pointer"
                  >
                    {num.n}
                  </text>
                );
              })}
            </g>
          )}
        </svg>

        <div className="absolute bottom-2.5 right-3 font-mono text-xs tabular-nums text-[#5E5A52] bg-[#FAF8F4]/90 px-2 py-0.5 rounded border border-[#E5E1D8]">
          {displayedStep} / {totalStrokes}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 max-w-[300px] mx-auto w-full">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause stroke animation' : 'Play stroke animation'}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg bg-[#1C1B19] text-white text-xs font-medium hover:bg-[#33312E] transition-colors whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : revealedCount >= totalStrokes ? 'Replay' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={handleStepBack}
            disabled={revealedCount <= 0}
            aria-label="Previous stroke"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-[#1C1B19] dark:text-[#F3EFE6] hover:bg-[#F3EFE6] dark:hover:bg-[#22201D] disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleStepForward}
            disabled={revealedCount >= totalStrokes}
            aria-label="Next stroke"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-[#1C1B19] dark:text-[#F3EFE6] hover:bg-[#F3EFE6] dark:hover:bg-[#22201D] disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleReplay}
            aria-label="Restart animation"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-[#1C1B19] dark:text-[#F3EFE6] hover:bg-[#F3EFE6] dark:hover:bg-[#22201D] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {!compact && (
          <div className="flex items-center gap-1">
            {strokeData.nums.length > 0 && (
              <button
                type="button"
                onClick={() => setShowNumbers((v) => !v)}
                aria-pressed={showNumbers}
                aria-label="Toggle stroke numbers"
                className={`inline-flex items-center gap-1 h-10 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  showNumbers
                    ? 'border-[#2B4C7E] bg-[#2B4C7E]/10 text-[#2B4C7E] dark:text-[#6D94CE]'
                    : 'border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-[#5E5A52] dark:text-[#A39E93]'
                }`}
              >
                <Hash className="w-3.5 h-3.5" />
                <span>Numbers</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const idx = SPEED_OPTIONS.indexOf(speed as (typeof SPEED_OPTIONS)[number]);
                setSpeed(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
              }}
              aria-label="Change animation speed"
              className="inline-flex items-center justify-center h-10 px-2.5 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] font-mono text-xs tabular-nums text-[#1C1B19] dark:text-[#F3EFE6] hover:bg-[#F3EFE6] dark:hover:bg-[#22201D] transition-colors whitespace-nowrap shrink-0"
            >
              {speed}x
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function KanjiStrokePlayer({
  character,
  autoPlay = true,
  compact = false,
  className = '',
}: KanjiStrokePlayerProps) {
  const { data: strokeData, isPending, isError, refetch } = useStrokes(character);

  if (isPending) {
    return (
      <div className={`flex flex-col gap-3 ${className}`}>
        <div className="relative mx-auto w-full max-w-[300px] aspect-square bg-white dark:bg-[#141311] border border-[#D8D2C5] dark:border-[#2C2A25] rounded-xl flex flex-col items-center justify-center gap-2">
          <span className="font-display text-6xl font-bold text-[#D8D2C5] dark:text-[#3A3731] animate-pulse select-none">
            {character}
          </span>
          <span className="text-xs text-[#6E695F] dark:text-[#A39E93]">
            Loading KanjiVG strokes...
          </span>
        </div>
      </div>
    );
  }

  if (isError || !strokeData) {
    return (
      <div className={`flex flex-col gap-3 ${className}`}>
        <div className="relative mx-auto w-full max-w-[300px] aspect-square bg-white dark:bg-[#141311] border border-[#D8D2C5] dark:border-[#2C2A25] rounded-xl flex flex-col items-center justify-center gap-3 p-4 text-center">
          <AlertCircle className="w-6 h-6 text-[#C83E3B]" aria-hidden="true" />
          <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            Stroke order unavailable for {character}.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="h-9 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D]"
          >
            Retry Fetch
          </button>
        </div>
      </div>
    );
  }

  return (
    <StrokePlayerCanvas
      key={`${character}-${strokeData.code}`}
      character={character}
      strokeData={strokeData}
      autoPlay={autoPlay}
      compact={compact}
      className={className}
    />
  );
}
