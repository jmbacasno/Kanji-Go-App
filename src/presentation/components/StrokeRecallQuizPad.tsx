import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
} from 'lucide-react';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import { StrokeArrowBadge } from '@/presentation/components/StrokeArrowBadge';
import {
  getAngleAtSampleIndex,
  polylineLength,
  type StrokePoint,
} from '@/presentation/utils/geometry';
import {
  matchExpectedStroke,
  type MatchFailure,
  type SampledStroke,
} from '@/presentation/utils/strokeMatcher';
import {
  pointsToSvgPath,
  sampleSvgPath,
} from '@/presentation/utils/svgPathSampler';
import {
  playCorrectSound,
  playIncorrectSound,
  playStrokeMatchSound,
} from '@/presentation/hooks/soundEffects';
import { useSettingsQuery } from '@/presentation/hooks/useAppData';
import { useStrokes } from '@/presentation/hooks/useStrokes';

export interface StrokeRecallResult {
  totalStrokes: number;
  totalMistakes: number;
  usedHint: boolean;
}

interface StrokeRecallQuizPadProps {
  character: string;
  onComplete?: (result: StrokeRecallResult) => void;
}

interface InnerRecallPadProps {
  character: string;
  strokeData: KanjiStrokeData;
  onComplete?: (result: StrokeRecallResult) => void;
}

function getMismatchMessage(strokeNumber: number, reason?: MatchFailure): string {
  switch (reason) {
    case 'wrong-order':
      return `That looks like a later stroke — draw stroke ${strokeNumber} first`;
    case 'wrong-direction':
      return `Right shape, wrong direction for stroke ${strokeNumber}`;
    case 'too-short':
      return `Stroke ${strokeNumber} was too short`;
    case 'wrong-start':
      return `Start closer to where stroke ${strokeNumber} begins`;
    case 'wrong-end':
      return `End closer to where stroke ${strokeNumber} finishes`;
    case 'wrong-angle':
      return `Check the angle of stroke ${strokeNumber}`;
    default:
      return `Not quite stroke ${strokeNumber}`;
  }
}

function InnerRecallPad({
  character,
  strokeData,
  onComplete,
}: InnerRecallPadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { settings } = useSettingsQuery();
  const soundEnabled = settings.soundEnabled ?? true;
  const [matchedCount, setMatchedCount] = useState<number>(0);
  const [strokeMistakes, setStrokeMistakes] = useState<number>(0);
  const [totalMistakes, setTotalMistakes] = useState<number>(0);
  const [usedHint, setUsedHint] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [activeDraw, setActiveDraw] = useState<StrokePoint[] | null>(null);
  const [lastMissedPath, setLastMissedPath] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'neutral' | 'error' | 'hint' | 'success';
    text: string;
  }>({
    tone: 'neutral',
    text: 'Draw stroke 1 from memory.',
  });

  const sampledStrokes = useMemo<SampledStroke[]>(() => {
    return strokeData.paths
      .map((p) => sampleSvgPath(p.d, 32))
      .filter((s): s is SampledStroke => Boolean(s));
  }, [strokeData]);

  const totalStrokes = sampledStrokes.length;
  const isComplete = matchedCount >= totalStrokes && totalStrokes > 0;
  const showStartGuide = !isComplete && matchedCount === 0 && !showHint;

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

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (isComplete) return;
    const pt = toSvgCoords(e);
    if (!pt) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveDraw([pt]);
    setLastMissedPath(null);
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!activeDraw || isComplete) return;
    const pt = toSvgCoords(e);
    if (!pt) return;
    setActiveDraw((prev) => (prev ? [...prev, pt] : [pt]));
  };

  const finishStroke = () => {
    if (!activeDraw || isComplete) {
      setActiveDraw(null);
      return;
    }

    const drawn = activeDraw;
    setActiveDraw(null);

    if (drawn.length < 2 || polylineLength(drawn) < 2) return;

    const target = sampledStrokes[matchedCount];
    if (!target) return;

    const result = matchExpectedStroke(
      drawn,
      target,
      sampledStrokes.slice(matchedCount + 1)
    );

    if (result.matched) {
      const nextMatched = matchedCount + 1;
      setMatchedCount(nextMatched);
      setStrokeMistakes(0);
      setShowHint(false);
      setLastMissedPath(null);

      if (nextMatched >= totalStrokes) {
        playCorrectSound(soundEnabled);
        setFeedback({
          tone: 'success',
          text: `All ${totalStrokes} strokes matched!`,
        });
        onComplete?.({
          totalStrokes,
          totalMistakes,
          usedHint,
        });
      } else {
        playStrokeMatchSound(soundEnabled);
        setFeedback({
          tone: 'success',
          text: `Stroke ${nextMatched} matched! Draw stroke ${nextMatched + 1}.`,
        });
      }
      return;
    }

    playIncorrectSound(soundEnabled);
    const nextStrokeMisses = strokeMistakes + 1;
    setStrokeMistakes(nextStrokeMisses);
    setTotalMistakes((m) => m + 1);
    setLastMissedPath(pointsToSvgPath(drawn));

    if (nextStrokeMisses >= 3) {
      setShowHint(true);
      setUsedHint(true);
      setFeedback({
        tone: 'hint',
        text: `3rd miss on stroke ${matchedCount + 1} — follow the dashed hint & arrow.`,
      });
    } else {
      setFeedback({
        tone: 'error',
        text: `${getMismatchMessage(matchedCount + 1, result.reason)} (${nextStrokeMisses}/3 before hint).`,
      });
    }
  };

  const handleReset = () => {
    setMatchedCount(0);
    setStrokeMistakes(0);
    setTotalMistakes(0);
    setUsedHint(false);
    setShowHint(false);
    setActiveDraw(null);
    setLastMissedPath(null);
    setFeedback({
      tone: 'neutral',
      text: 'Draw stroke 1 from memory.',
    });
  };

  const activeSampled = !isComplete ? sampledStrokes[matchedCount] : null;
  const startGuidePos = activeSampled?.points[0] ?? null;
  const startGuideAngle = activeSampled
    ? getAngleAtSampleIndex(activeSampled.points, 0)
    : 0;

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="relative w-full max-w-[300px] aspect-square bg-white border border-[#D8D2C5] dark:border-[#2C2A25] rounded-xl overflow-hidden">
        <svg
          ref={svgRef}
          viewBox="0 0 109 109"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full h-full touch-none select-none cursor-crosshair"
          role="img"
          aria-label={`Stroke recall drawing pad for ${character}`}
        >
          <g stroke="#EAE5DB" strokeWidth="0.6" strokeDasharray="2.5 2.5" fill="none">
            <line x1="54.5" y1="0" x2="54.5" y2="109" />
            <line x1="0" y1="54.5" x2="109" y2="54.5" />
          </g>
          <g stroke="#F1EDE4" strokeWidth="0.45" fill="none">
            <line x1="0" y1="0" x2="109" y2="109" />
            <line x1="109" y1="0" x2="0" y2="109" />
          </g>

          <AnimatePresence>
            {showStartGuide && startGuidePos && (
              <motion.g
                key="first-stroke-start-guide"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="pointer-events-none"
              >
                <StrokeArrowBadge
                  x={startGuidePos.x}
                  y={startGuidePos.y}
                  angle={startGuideAngle}
                  color="#C83E3B"
                  radius={5.5}
                />
              </motion.g>
            )}
          </AnimatePresence>

          {showHint && !isComplete && strokeData.paths[matchedCount] && (
            <g className="pointer-events-none">
              <path
                d={strokeData.paths[matchedCount].d}
                fill="none"
                stroke="#2B4C7E"
                strokeOpacity="0.48"
                strokeWidth="4.6"
                strokeDasharray="2.8 2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {startGuidePos && (
                <StrokeArrowBadge
                  x={startGuidePos.x}
                  y={startGuidePos.y}
                  angle={startGuideAngle}
                  color="#2B4C7E"
                  radius={5.5}
                />
              )}
            </g>
          )}

          <g
            fill="none"
            stroke="#1C1B19"
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {strokeData.paths.slice(0, matchedCount).map((stroke) => (
              <path key={`recall-matched-${stroke.id}`} d={stroke.d} />
            ))}
          </g>

          {lastMissedPath && (
            <path
              d={lastMissedPath}
              fill="none"
              stroke="#C83E3B"
              strokeOpacity="0.38"
              strokeWidth="4.2"
              strokeDasharray="2 2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {activeDraw && (
            <path
              d={pointsToSvgPath(activeDraw)}
              fill="none"
              stroke="#1C1B19"
              strokeWidth="4.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>

        <div className="absolute bottom-2.5 right-3 font-mono text-xs tabular-nums text-[#5E5A52] bg-[#FAF8F4]/90 px-2 py-0.5 rounded border border-[#E5E1D8] pointer-events-none">
          {matchedCount} / {totalStrokes}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 w-full max-w-[300px]">
        <div
          className={`text-xs flex items-center gap-1.5 ${
            feedback.tone === 'success'
              ? 'text-[#2E7D5B] dark:text-[#57B389] font-medium'
              : feedback.tone === 'error'
                ? 'text-[#C83E3B] dark:text-[#F06B68]'
                : feedback.tone === 'hint'
                  ? 'text-[#2B4C7E] dark:text-[#6D94CE] font-medium'
                  : 'text-[#5E5A52] dark:text-[#A39E93]'
          }`}
        >
          {feedback.tone === 'success' && isComplete && (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          {feedback.tone === 'hint' && (
            <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#22201D] transition-colors shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}

export function StrokeRecallQuizPad({
  character,
  onComplete,
}: StrokeRecallQuizPadProps) {
  const { data: strokeData, isPending, isError, refetch } = useStrokes(character);

  if (isPending) {
    return (
      <div className="mx-auto w-full max-w-[300px] aspect-square bg-white dark:bg-[#141311] border border-[#D8D2C5] dark:border-[#2C2A25] rounded-xl flex items-center justify-center text-xs text-[#6E695F] dark:text-[#A39E93]">
        Loading stroke quiz...
      </div>
    );
  }

  if (isError || !strokeData) {
    return (
      <div className="mx-auto w-full max-w-[300px] aspect-square bg-white dark:bg-[#141311] border border-[#D8D2C5] dark:border-[#2C2A25] rounded-xl flex flex-col items-center justify-center gap-2 p-4 text-center">
        <AlertCircle className="w-5 h-5 text-[#C83E3B]" aria-hidden="true" />
        <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
          Stroke recall unavailable for {character}.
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
    <InnerRecallPad
      key={`recall-${character}-${strokeData.code}`}
      character={character}
      strokeData={strokeData}
      onComplete={onComplete}
    />
  );
}
