import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  RotateCcw,
} from 'lucide-react';
import type { KanjiStrokeData, KanjiStrokeGroup } from '@/domain/entities/stroke';
import { StrokeArrowBadge } from '@/presentation/components/StrokeArrowBadge';
import { Button } from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useUserQuery } from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useStrokes } from '@/presentation/hooks/useStrokes';
import {
  playCorrectSound,
  playIncorrectSound,
  playStrokeMatchSound,
} from '@/presentation/hooks/soundEffects';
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

export interface StrokeRecallResult {
  totalStrokes: number;
  totalMistakes: number;
  usedHint: boolean;
  missingElement?: string;
  missingPosition?: string;
  fallbackToFull?: boolean;
}

interface StrokeRecallQuizPadProps {
  character: string;
  missingComponentMode?: boolean;
  targetGroupIndex?: number;
  selectionSeed?: string;
  onComplete?: (result: StrokeRecallResult) => void;
}

interface InnerRecallPadProps {
  character: string;
  strokeData: KanjiStrokeData;
  missingComponentMode: boolean;
  targetGroupIndex?: number;
  selectionSeed: string;
  onComplete?: (result: StrokeRecallResult) => void;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function selectMissingComponentGroup(
  groups: readonly KanjiStrokeGroup[] | undefined,
  totalStrokes: number,
  seedKey: string
): KanjiStrokeGroup | null {
  if (!groups || groups.length < 2 || totalStrokes < 3) {
    return null;
  }

  const valid = groups.filter(
    (g) =>
      g.strokeIndices.length >= 1 &&
      g.strokeIndices.length < totalStrokes &&
      totalStrokes - g.strokeIndices.length >= 1
  );
  if (valid.length === 0) return null;

  const multiStroke = valid.filter((g) => g.strokeIndices.length >= 2);
  const candidates = multiStroke.length > 0 ? multiStroke : valid;
  return candidates[hashSeed(seedKey) % candidates.length];
}

const POSITION_LABELS: Record<string, string> = {
  kamae: 'enclosure',
  kamae1: 'enclosure',
  kamae2: 'enclosure',
  tare: 'top-left',
  nyo: 'bottom-left',
  nyoc: 'bottom-left',
};

function formatGroupPositionLabel(position?: string): string {
  if (!position) return 'part';
  const normalized = position.replace(/\d+$/, '').trim();
  const mapped = POSITION_LABELS[position] ?? POSITION_LABELS[normalized];
  if (mapped) return `${mapped} part`;
  return `${normalized.replace(/-/g, ' ')} part`;
}

function getMismatchMessage(
  stepNumber: number,
  isMissingMode: boolean,
  reason?: MatchFailure
): string {
  const label = isMissingMode ? `missing stroke ${stepNumber}` : `stroke ${stepNumber}`;
  switch (reason) {
    case 'wrong-order':
      return `That looks like a later stroke — draw ${label} first`;
    case 'wrong-direction':
      return `Right shape, wrong direction for ${label}`;
    case 'too-short':
      return `${label[0].toUpperCase()}${label.slice(1)} was too short`;
    case 'wrong-start':
      return `Start closer to where ${label} begins`;
    case 'wrong-end':
      return `End closer to where ${label} finishes`;
    case 'wrong-angle':
      return `Check the angle of ${label}`;
    default:
      return `Not quite ${label}`;
  }
}

function InnerRecallPad({
  character,
  strokeData,
  missingComponentMode,
  targetGroupIndex,
  selectionSeed,
  onComplete,
}: InnerRecallPadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { kanjiService } = useAppServices();
  const { user } = useUserQuery();
  const soundEnabled = user.soundEnabled ?? true;

  const missingGroup = useMemo(() => {
    if (!missingComponentMode) return null;
    if (targetGroupIndex !== undefined) {
      const pinned = strokeData.groups?.[targetGroupIndex];
      if (
        pinned &&
        pinned.strokeIndices.length >= 1 &&
        pinned.strokeIndices.length < strokeData.paths.length
      ) {
        return pinned;
      }
    }
    return selectMissingComponentGroup(
      strokeData.groups,
      strokeData.paths.length,
      selectionSeed
    );
  }, [
    missingComponentMode,
    targetGroupIndex,
    strokeData.groups,
    strokeData.paths.length,
    selectionSeed,
  ]);

  const isMissingMode = Boolean(missingGroup);
  const isFallbackToFull = missingComponentMode && !missingGroup;

  const { targetIndices, anchorIndices } = useMemo(() => {
    if (!missingGroup) {
      return {
        targetIndices: strokeData.paths.map((_, idx) => idx),
        anchorIndices: [] as number[],
      };
    }
    const targetSet = new Set(missingGroup.strokeIndices);
    const targets = strokeData.paths
      .map((_, idx) => idx)
      .filter((idx) => targetSet.has(idx));
    const anchors = strokeData.paths
      .map((_, idx) => idx)
      .filter((idx) => !targetSet.has(idx));
    return { targetIndices: targets, anchorIndices: anchors };
  }, [missingGroup, strokeData.paths]);

  const targetPaths = useMemo(
    () => targetIndices.map((idx) => strokeData.paths[idx]),
    [targetIndices, strokeData.paths]
  );

  const sampledStrokes = useMemo<SampledStroke[]>(() => {
    return targetPaths
      .map((p) => sampleSvgPath(p.d, 32))
      .filter((s): s is SampledStroke => Boolean(s));
  }, [targetPaths]);

  const missingBounds = useMemo(() => {
    if (!isMissingMode || sampledStrokes.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const stroke of sampledStrokes) {
      for (const pt of stroke.points) {
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      }
    }
    if (!Number.isFinite(minX)) return null;
    const pad = 4;
    const x = Math.max(2.5, minX - pad);
    const y = Math.max(2.5, minY - pad);
    const right = Math.min(106.5, maxX + pad);
    const bottom = Math.min(106.5, maxY + pad);
    return {
      x,
      y,
      width: Math.max(10, right - x),
      height: Math.max(10, bottom - y),
    };
  }, [isMissingMode, sampledStrokes]);

  const totalTargetStrokes = sampledStrokes.length;

  const initialMessage = isMissingMode
    ? `Draw the missing ${formatGroupPositionLabel(missingGroup?.position)} (${totalTargetStrokes} ${totalTargetStrokes === 1 ? 'stroke' : 'strokes'}).`
    : isFallbackToFull
      ? 'Single-part kanji — draw stroke 1 from memory.'
      : 'Draw stroke 1 from memory.';

  const [matchedCount, setMatchedCount] = useState<number>(0);
  const [strokeMistakes, setStrokeMistakes] = useState<number>(0);
  const [totalMistakes, setTotalMistakes] = useState<number>(0);
  const [usedHint, setUsedHint] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [showPartClue, setShowPartClue] = useState<boolean>(false);
  const [activeDraw, setActiveDraw] = useState<StrokePoint[] | null>(null);
  const [lastMissedPath, setLastMissedPath] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'neutral' | 'error' | 'hint' | 'success';
    text: string;
  }>({
    tone: 'neutral',
    text: initialMessage,
  });

  const clueQuery = useQuery({
    queryKey: [
      ...queryKeys.kanjiLibrary,
      'component-clue',
      missingGroup?.element ?? '',
    ],
    queryFn: () =>
      kanjiService.getComponentByGlyph(missingGroup?.element ?? ''),
    enabled: isMissingMode && Boolean(missingGroup?.element) && showPartClue,
  });

  const isComplete = matchedCount >= totalTargetStrokes && totalTargetStrokes > 0;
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

      if (nextMatched >= totalTargetStrokes) {
        playCorrectSound(soundEnabled);
        setFeedback({
          tone: 'success',
          text: isMissingMode
            ? `Missing part complete! (${totalTargetStrokes}/${totalTargetStrokes} strokes)`
            : `All ${totalTargetStrokes} strokes matched!`,
        });
        onComplete?.({
          totalStrokes: totalTargetStrokes,
          totalMistakes,
          usedHint,
          ...(isMissingMode
            ? {
                missingElement: missingGroup?.element,
                missingPosition: missingGroup?.position,
              }
            : {}),
          ...(isFallbackToFull ? { fallbackToFull: true } : {}),
        });
      } else {
        playStrokeMatchSound(soundEnabled);
        setFeedback({
          tone: 'success',
          text: isMissingMode
            ? `Matched! Draw missing stroke ${nextMatched + 1} of ${totalTargetStrokes}.`
            : `Stroke ${nextMatched} matched! Draw stroke ${nextMatched + 1}.`,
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
        text: `3rd miss — follow the dashed hint & arrow for stroke ${matchedCount + 1}.`,
      });
    } else {
      setFeedback({
        tone: 'error',
        text: `${getMismatchMessage(matchedCount + 1, isMissingMode, result.reason)} (${nextStrokeMisses}/3 before hint).`,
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
      text: initialMessage,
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
          aria-label={
            isMissingMode
              ? `Draw the missing component for ${character}`
              : `Stroke recall drawing pad for ${character}`
          }
        >
          <g stroke="#EAE5DB" strokeWidth="0.6" strokeDasharray="2.5 2.5" fill="none">
            <line x1="54.5" y1="0" x2="54.5" y2="109" />
            <line x1="0" y1="54.5" x2="109" y2="54.5" />
          </g>
          <g stroke="#F1EDE4" strokeWidth="0.45" fill="none">
            <line x1="0" y1="0" x2="109" y2="109" />
            <line x1="109" y1="0" x2="0" y2="109" />
          </g>

          {missingBounds && !isComplete && (
            <rect
              x={missingBounds.x}
              y={missingBounds.y}
              width={missingBounds.width}
              height={missingBounds.height}
              rx={3}
              fill="#C83E3B"
              fillOpacity="0.035"
              stroke="#C83E3B"
              strokeOpacity="0.32"
              strokeWidth="0.8"
              strokeDasharray="2.5 2"
              className="pointer-events-none"
            />
          )}

          {anchorIndices.length > 0 && (
            <g
              fill="none"
              stroke={isComplete ? '#1C1B19' : '#4A4640'}
              strokeWidth="4.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none"
            >
              {anchorIndices.map((idx) => (
                <path
                  key={`recall-anchor-${strokeData.paths[idx].id}`}
                  d={strokeData.paths[idx].d}
                />
              ))}
            </g>
          )}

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

          {showHint && !isComplete && targetPaths[matchedCount] && (
            <g className="pointer-events-none">
              <path
                d={targetPaths[matchedCount].d}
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
            {targetPaths.slice(0, matchedCount).map((stroke) => (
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
          {matchedCount} / {totalTargetStrokes}
        </div>
      </div>

      {isMissingMode && showPartClue && missingGroup?.element && (
        <div className="w-full max-w-[300px] px-3 py-1.5 rounded-lg border border-[#2B4C7E]/30 bg-[#2B4C7E]/8 text-xs text-center text-[#2B4C7E] dark:text-[#6D94CE]">
          Missing {formatGroupPositionLabel(missingGroup.position)}:{' '}
          <span className="font-display font-bold">{missingGroup.element}</span>
          {clueQuery.data?.meanings?.[0]
            ? ` — ${clueQuery.data.meanings.slice(0, 2).join(', ')}`
            : ''}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 w-full max-w-[300px]">
        <div
          className={`text-xs flex items-center gap-1.5 min-w-0 ${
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

        <div className="flex items-center gap-1.5 shrink-0">
          {isMissingMode && !isComplete && missingGroup?.element && (
            <Button
              type="button"
              variant={showPartClue ? 'secondary' : 'outline'}
              size="sm"
              onPress={() => setShowPartClue((v) => !v)}
              aria-pressed={showPartClue}
              className="text-xs"
            >
              <HelpCircle className="size-3.5" aria-hidden="true" />
              <span>{showPartClue ? 'Hide' : 'Clue'}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onPress={handleReset}
            className="text-xs"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Reset</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function StrokeRecallQuizPad({
  character,
  missingComponentMode = false,
  targetGroupIndex,
  selectionSeed,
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
        <Button
          type="button"
          variant="outline"
          size="sm"
          onPress={() => void refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <InnerRecallPad
      key={`recall-${character}-${strokeData.code}-${missingComponentMode ? 'missing' : 'full'}-${targetGroupIndex ?? 'auto'}`}
      character={character}
      strokeData={strokeData}
      missingComponentMode={missingComponentMode}
      targetGroupIndex={targetGroupIndex}
      selectionSeed={selectionSeed ?? character}
      onComplete={onComplete}
    />
  );
}
