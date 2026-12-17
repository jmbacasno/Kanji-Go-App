import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import { StrokeArrowBadge } from '@/components/StrokeArrowBadge';
import { useStrokes } from '@/hooks/useStrokes';
import {
  playCorrectSound,
  playStrokeMatchSound,
} from '@/services/soundEffects';
import {
  distanceBetween,
  getAngleAtSampleIndex,
  pointsToSvgPath,
  sampleSvgPath,
  type SampledStroke,
  type StrokePoint,
} from '@/services/strokeMatcher';
import { useKanjiStore } from '@/store/useKanjiStore';
import type { KanjiStrokeData } from '@/types/kanji';

interface GuidedStrokeDragPadProps {
  character: string;
  onComplete?: () => void;
}

interface InnerGuidedPadProps {
  character: string;
  strokeData: KanjiStrokeData;
  onComplete?: () => void;
}

function InnerGuidedPad({
  character,
  strokeData,
  onComplete,
}: InnerGuidedPadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const soundEnabled = useKanjiStore((s) => s.settings.soundEnabled ?? true);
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

  const toSvgCoords = (e: ReactPointerEvent<SVGSVGElement>): StrokePoint | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.min(109, ((e.clientX - rect.left) / rect.width) * 109)),
      y: Math.max(0, Math.min(109, ((e.clientY - rect.top) / rect.height) * 109)),
    };
  };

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
          onComplete?.();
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

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="relative w-full max-w-[300px] aspect-square bg-white border border-[#D8D2C5] dark:border-[#2C2A25] rounded-xl overflow-hidden">
        <svg
          ref={svgRef}
          viewBox="0 0 109 109"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full touch-none select-none cursor-grab active:cursor-grabbing"
          role="img"
          aria-label={`Guided stroke drag pad for ${character}`}
        >
          {/* Grid Crosshairs */}
          <g stroke="#EAE5DB" strokeWidth="0.6" strokeDasharray="2.5 2.5" fill="none">
            <line x1="54.5" y1="0" x2="54.5" y2="109" />
            <line x1="0" y1="54.5" x2="109" y2="54.5" />
          </g>
          <g stroke="#F1EDE4" strokeWidth="0.45" fill="none">
            <line x1="0" y1="0" x2="109" y2="109" />
            <line x1="109" y1="0" x2="0" y2="109" />
          </g>

          {/* All Ghost Strokes */}
          <g
            fill="none"
            stroke="#E5E0D5"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {strokeData.paths.map((stroke) => (
              <path key={`guided-ghost-${stroke.id}`} d={stroke.d} />
            ))}
          </g>

          {/* Completed Strokes in Sumi Ink */}
          <g
            fill="none"
            stroke="#1C1B19"
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {strokeData.paths.slice(0, completedStrokes).map((stroke) => (
              <path key={`guided-done-${stroke.id}`} d={stroke.d} />
            ))}
          </g>

          {/* Active Target Track + Dragged Progress Trail */}
          {!isAllDone && strokeData.paths[completedStrokes] && (
            <>
              <path
                d={strokeData.paths[completedStrokes].d}
                fill="none"
                stroke="#2B4C7E"
                strokeOpacity="0.35"
                strokeWidth="5"
                strokeDasharray="2.2 2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {sampleIndex > 0 && (
                <path
                  d={partialTrailPath}
                  fill="none"
                  stroke="#C83E3B"
                  strokeWidth="4.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </>
          )}

          {/* Stroke Numbers */}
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
                      ? '#2E7D5B'
                      : idx === completedStrokes
                        ? '#C83E3B'
                        : '#A8A297'
                  }
                >
                  {num.n}
                </text>
              ))}
            </g>
          )}

          {/* Interactive Drag Guide Handle (Red Circle + White Arrow + Shadow) */}
          {handlePos && !isAllDone && (
            <StrokeArrowBadge
              x={handlePos.x}
              y={handlePos.y}
              angle={handleAngle}
              color="#C83E3B"
              radius={5.6}
            />
          )}
        </svg>

        <div className="absolute bottom-2.5 right-3 font-mono text-xs tabular-nums text-[#5E5A52] bg-[#FAF8F4]/90 px-2 py-0.5 rounded border border-[#E5E1D8] pointer-events-none">
          {completedStrokes} / {totalStrokes}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 w-full max-w-[300px]">
        <div className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
          {isAllDone ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#2E7D5B] dark:text-[#57B389]">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>All {totalStrokes} strokes traced!</span>
            </span>
          ) : (
            <span>Drag the red arrow along stroke {completedStrokes + 1}</span>
          )}
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#22201D] transition-colors shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Restart</span>
        </button>
      </div>
    </div>
  );
}

export function GuidedStrokeDragPad({
  character,
  onComplete,
}: GuidedStrokeDragPadProps) {
  const { data: strokeData, isPending, isError, refetch } = useStrokes(character);

  if (isPending) {
    return (
      <div className="mx-auto w-full max-w-[300px] aspect-square bg-white dark:bg-[#141311] border border-[#D8D2C5] dark:border-[#2C2A25] rounded-xl flex items-center justify-center text-xs text-[#6E695F] dark:text-[#A39E93]">
        Loading guided strokes...
      </div>
    );
  }

  if (isError || !strokeData) {
    return (
      <div className="mx-auto w-full max-w-[300px] aspect-square bg-white dark:bg-[#141311] border border-[#D8D2C5] dark:border-[#2C2A25] rounded-xl flex flex-col items-center justify-center gap-2 p-4 text-center">
        <AlertCircle className="w-5 h-5 text-[#C83E3B]" aria-hidden="true" />
        <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
          Stroke guide unavailable for {character}.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="h-8 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <InnerGuidedPad
      key={`guided-${character}-${strokeData.code}`}
      character={character}
      strokeData={strokeData}
      onComplete={onComplete}
    />
  );
}
