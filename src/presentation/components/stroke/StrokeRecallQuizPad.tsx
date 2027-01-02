import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  RotateCcw,
} from 'lucide-react';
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
import {
  formatGroupPositionLabel,
  getMismatchMessage,
  selectMissingComponentGroup,
} from '@/presentation/components/stroke/strokeRecallHelpers';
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
  clientPointToSvgCoords,
  getAngleAtSampleIndex,
  polylineLength,
  type StrokePoint,
} from '@/presentation/utils/stroke/geometry';
import {
  matchExpectedStroke,
  type SampledStroke,
} from '@/presentation/utils/stroke/strokeMatcher';
import {
  pointsToSvgPath,
  sampleSvgPath,
} from '@/presentation/utils/stroke/svgPathSampler';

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
  guidedMode?: boolean;
  targetGroupIndex?: number;
  selectionSeed?: string;
  showGrid?: boolean;
  size?: StrokePadSize;
  className?: string;
  canvasClassName?: string;
  onComplete?: (result: StrokeRecallResult) => void;
}

interface InnerRecallPadProps {
  character: string;
  strokeData: KanjiStrokeData;
  missingComponentMode: boolean;
  guidedMode: boolean;
  targetGroupIndex?: number;
  selectionSeed: string;
  showGrid: boolean;
  size: StrokePadSize;
  className?: string;
  canvasClassName?: string;
  onComplete?: (result: StrokeRecallResult) => void;
}

function InnerRecallPad({
  character,
  strokeData,
  missingComponentMode,
  guidedMode,
  targetGroupIndex,
  selectionSeed,
  showGrid,
  size,
  className,
  canvasClassName,
  onComplete,
}: InnerRecallPadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { kanjiService, strokeService } = useAppServices();
  const { user } = useUserQuery();
  const soundEnabled = user.soundEnabled ?? true;

  const missingGroup = useMemo(() => {
    if (!missingComponentMode) return null;
    const validIndices = strokeService.getValidComponentGroupIndices(
      strokeData.groups,
      strokeData.paths.length
    );
    if (
      targetGroupIndex !== undefined &&
      validIndices.includes(targetGroupIndex)
    ) {
      const pinned = strokeData.groups?.[targetGroupIndex];
      if (pinned) return pinned;
    }
    return selectMissingComponentGroup(
      strokeData.groups,
      validIndices,
      selectionSeed
    );
  }, [
    missingComponentMode,
    targetGroupIndex,
    strokeService,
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
    : guidedMode
      ? 'Follow the arrow and guide for stroke 1.'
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
  const showStartGuide =
    !isComplete && !guidedMode && matchedCount === 0 && !showHint;
  const showActiveGuide = !isComplete && (guidedMode || showHint);

  const toSvgCoords = (e: ReactPointerEvent<SVGSVGElement>): StrokePoint | null =>
    clientPointToSvgCoords(svgRef.current, e.clientX, e.clientY, STROKE_VIEWBOX_SIZE);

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
            : guidedMode
              ? `Stroke ${nextMatched} matched! Follow the guide for stroke ${nextMatched + 1}.`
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

    if (guidedMode) {
      setFeedback({
        tone: 'error',
        text: `${getMismatchMessage(matchedCount + 1, false, result.reason)} — follow the dashed guide & arrow.`,
      });
    } else if (nextStrokeMisses >= 3) {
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

  const footer = (
    <>
      {isMissingMode && showPartClue && missingGroup?.element && (
        <div className="w-full px-3 py-1.5 rounded-lg border border-info/30 bg-info/10 text-sm text-center text-info">
          Missing {formatGroupPositionLabel(missingGroup.position)}:{' '}
          <span className="font-display font-bold">{missingGroup.element}</span>
          {clueQuery.data?.meanings?.[0]
            ? ` — ${clueQuery.data.meanings.slice(0, 2).join(', ')}`
            : ''}
        </div>
      )}

      <div className="flex flex-col gap-2 w-full">
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-mono text-sm tabular-nums text-on-surface-subtle"
            aria-live="polite"
          >
            {matchedCount} / {totalTargetStrokes} strokes
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {isMissingMode && !isComplete && missingGroup?.element && (
              <Button
                type="button"
                variant={showPartClue ? 'secondary' : 'outline'}
                size="sm"
                onPress={() => setShowPartClue((v) => !v)}
                aria-pressed={showPartClue}
                className="text-sm"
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
              className="text-sm"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          </div>
        </div>

        <div
          className={`text-sm flex items-center gap-1.5 min-w-0 ${
            feedback.tone === 'success'
              ? 'text-success font-medium'
              : feedback.tone === 'error'
                ? 'text-danger'
                : feedback.tone === 'hint'
                  ? 'text-info font-medium'
                  : 'text-on-surface-subtle'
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
      </div>
    </>
  );

  return (
    <StrokePadFrame
      svgRef={svgRef}
      mode="draw"
      size={size}
      ariaLabel={
        isMissingMode
          ? `Draw the missing component for ${character}`
          : guidedMode
            ? `Guided recall drawing pad for ${character}`
            : `Stroke recall drawing pad for ${character}`
      }
      showGrid={showGrid}
      className={className}
      canvasClassName={canvasClassName}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishStroke}
      onPointerCancel={finishStroke}
      footer={footer}
    >
      {missingBounds && !isComplete && (
        <rect
          x={missingBounds.x}
          y={missingBounds.y}
          width={missingBounds.width}
          height={missingBounds.height}
          rx={3}
          fill="var(--danger)"
          fillOpacity="0.045"
          stroke="var(--danger)"
          strokeOpacity="0.35"
          strokeWidth="0.8"
          strokeDasharray="2.5 2"
          className="pointer-events-none"
        />
      )}

      {anchorIndices.length > 0 && (
        <StrokePaths
          paths={anchorIndices.map((idx) => strokeData.paths[idx])}
          keyPrefix="recall-anchor"
          stroke={isComplete ? 'var(--on-surface)' : 'color-mix(in oklch, var(--on-surface) 64%, transparent)'}
          strokeWidth={STROKE_WIDTH.base}
          className="pointer-events-none"
        />
      )}

      {showActiveGuide && targetPaths[matchedCount] && (
        <path
          d={targetPaths[matchedCount].d}
          {...STROKE_PATH_PROPS}
          stroke="var(--info)"
          strokeOpacity="0.52"
          strokeWidth={STROKE_WIDTH.base}
          strokeDasharray="2.8 2.2"
          className="pointer-events-none"
        />
      )}

      <StrokePaths
        paths={targetPaths.slice(0, matchedCount)}
        keyPrefix="recall-matched"
        stroke="var(--on-surface)"
        strokeWidth={STROKE_WIDTH.base}
      />

      {lastMissedPath && (
        <path
          d={lastMissedPath}
          {...STROKE_PATH_PROPS}
          stroke="var(--danger)"
          strokeOpacity="0.42"
          strokeWidth={STROKE_WIDTH.missed}
          strokeDasharray="2 2"
        />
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
              color="var(--danger)"
              radius={5.5}
            />
          </motion.g>
        )}
      </AnimatePresence>

      {showActiveGuide && startGuidePos && (
        <StrokeArrowBadge
          x={startGuidePos.x}
          y={startGuidePos.y}
          angle={startGuideAngle}
          color={guidedMode ? 'var(--danger)' : 'var(--info)'}
          radius={5.5}
        />
      )}

      {activeDraw && (
        <path
          d={pointsToSvgPath(activeDraw)}
          {...STROKE_PATH_PROPS}
          stroke="var(--on-surface)"
          strokeWidth={STROKE_WIDTH.base}
        />
      )}
    </StrokePadFrame>
  );
}

export function StrokeRecallQuizPad({
  character,
  missingComponentMode = false,
  guidedMode = false,
  targetGroupIndex,
  selectionSeed,
  showGrid = true,
  size = 'md',
  className,
  canvasClassName,
  onComplete,
}: StrokeRecallQuizPadProps) {
  const { data: strokeData, isPending, isError, refetch } = useStrokes(character);

  if (isPending) {
    return (
      <StrokePadLoading
        character={character}
        message="Loading stroke quiz..."
        size={size}
        className={className}
        canvasClassName={canvasClassName}
      />
    );
  }

  if (isError || !strokeData) {
    return (
      <StrokePadError
        message={`Stroke recall unavailable for ${character}.`}
        onRetry={() => void refetch()}
        size={size}
        className={className}
        canvasClassName={canvasClassName}
      />
    );
  }

  return (
    <InnerRecallPad
      key={`recall-${character}-${strokeData.code}-${missingComponentMode ? 'missing' : guidedMode ? 'guided' : 'full'}-${targetGroupIndex ?? 'auto'}`}
      character={character}
      strokeData={strokeData}
      missingComponentMode={missingComponentMode}
      guidedMode={guidedMode}
      targetGroupIndex={targetGroupIndex}
      selectionSeed={selectionSeed ?? character}
      showGrid={showGrid}
      size={size}
      className={className}
      canvasClassName={canvasClassName}
      onComplete={onComplete}
    />
  );
}
