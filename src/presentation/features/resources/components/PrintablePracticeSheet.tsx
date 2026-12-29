import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import {
  PRACTICE_SHEET_COLORS as C,
  type GridStyle,
  type PracticeSheetOptions,
} from '@/presentation/features/resources/types';
import {
  formatGradeLabel,
  getSheetLayoutMetrics,
  paginatePracticeSheet,
} from '@/presentation/features/resources/utils/paginatePracticeSheet';
import { cn } from '@/presentation/utils/cn';

interface PracticeCellProps {
  character?: string;
  strokeData?: KanjiStrokeData | null;
  gridStyle: GridStyle;
  isModel?: boolean;
  isTrace?: boolean;
  standalone?: boolean;
}

function PracticeCell({
  character,
  strokeData,
  gridStyle,
  isModel = false,
  isTrace = false,
  standalone = false,
}: PracticeCellProps) {
  const showKanjiVG = (isModel || isTrace) && Boolean(strokeData?.paths.length);
  const showFallbackText =
    (isModel || isTrace) && !strokeData?.paths.length && Boolean(character);

  return (
    <div
      className="relative aspect-square w-full overflow-hidden"
      style={{
        backgroundColor: isModel ? C.tintBg : C.paper,
        borderColor: C.border,
        borderStyle: 'solid',
        borderWidth: standalone ? '0.9px' : '0 0.9px 0.9px 0',
      }}
    >
      {gridStyle === 'crosshair' && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <g
            stroke={C.guide}
            strokeWidth="0.9"
            strokeDasharray="4 3"
            strokeDashoffset="2"
          >
            <line x1="50" y1="50" x2="50" y2="0" />
            <line x1="50" y1="50" x2="50" y2="100" />
            <line x1="50" y1="50" x2="0" y2="50" />
            <line x1="50" y1="50" x2="100" y2="50" />
          </g>
        </svg>
      )}

      {gridStyle === 'dotted' && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <g fill={C.guide}>
            <circle cx="50" cy="50" r="0.85" />
            {[5, 10, 15, 20, 25, 30, 35, 40, 45].map((offset) => (
              <g key={`dot-${offset}`}>
                <circle cx="50" cy={50 - offset} r="0.85" />
                <circle cx="50" cy={50 + offset} r="0.85" />
                <circle cx={50 - offset} cy="50" r="0.85" />
                <circle cx={50 + offset} cy="50" r="0.85" />
              </g>
            ))}
          </g>
        </svg>
      )}

      {showKanjiVG && strokeData && (
        <svg
          viewBox="0 0 109 109"
          className="absolute inset-0 w-full h-full p-[8%] pointer-events-none"
          aria-hidden="true"
        >
          <g
            fill="none"
            stroke={C.ink}
            strokeOpacity={isModel ? '1' : '0.2'}
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {strokeData.paths.map((s) => (
              <path key={`${isModel ? 'model' : 'trace'}-${s.id}`} d={s.d} />
            ))}
          </g>
        </svg>
      )}

      {showFallbackText && character && (
        <svg
          viewBox="0 0 109 109"
          className="absolute inset-0 w-full h-full p-[8%] pointer-events-none select-none"
          aria-hidden="true"
        >
          <text
            x="54.5"
            y="56.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill={isModel ? C.ink : C.trace}
            fontSize="96"
            className="font-kanji"
          >
            {character}
          </text>
        </svg>
      )}
    </div>
  );
}

interface PrintablePracticeSheetProps {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData | null>;
  activePageIndex: number;
}

export function PrintablePracticeSheet({
  entries,
  options,
  strokesByChar,
  activePageIndex,
}: PrintablePracticeSheetProps) {
  const metrics = getSheetLayoutMetrics(options);
  const pages = paginatePracticeSheet(entries, options);
  const safeActiveIndex =
    pages.length === 0 ? 0 : Math.min(activePageIndex, pages.length - 1);

  return (
    <div id="practice-sheet-print-root">
      {pages.map((page) => {
        const isActive = page.pageIndex === safeActiveIndex;

        return (
          <article
            key={`sheet-page-${page.pageIndex}`}
            className={cn(
              'practice-sheet-page w-full bg-white text-[#1F1D1B] shadow-sm border border-[#E2DDD3] rounded-sm overflow-hidden flex-col justify-between',
              isActive ? 'flex' : 'hidden print:flex'
            )}
            style={{
              aspectRatio: `${metrics.widthMm} / ${metrics.heightMm}`,
              padding: `${(metrics.marginTop / metrics.heightMm) * 100}% ${(metrics.marginX / metrics.widthMm) * 100}% ${(metrics.marginBottom / metrics.heightMm) * 100}%`,
            }}
          >
            <div className="flex flex-col min-h-0 flex-1">
              {page.isFirstPage && (
                <header
                  className="flex items-end justify-between gap-4 pb-2 mb-3 shrink-0"
                  style={{ borderBottom: `1.5px solid ${C.ink}` }}
                >
                  <h2
                    className="font-heading font-bold tracking-tight leading-none truncate"
                    style={{
                      color: C.ink,
                      fontSize: 'clamp(0.95rem, 1.55vw, 1.35rem)',
                    }}
                  >
                    {options.title.trim() || 'Kanji Practice Sheet'}
                  </h2>
                  <div
                    className="flex items-center gap-3 shrink-0 font-body"
                    style={{
                      color: C.muted,
                      fontSize: 'clamp(0.55rem, 0.72vw, 0.72rem)',
                    }}
                  >
                    <span className="flex items-end gap-1 whitespace-nowrap">
                      <span>Name:</span>
                      <span
                        className="inline-block w-14 sm:w-20"
                        style={{ borderBottom: `0.9px solid ${C.border}` }}
                      />
                    </span>
                    <span className="flex items-end gap-1 whitespace-nowrap">
                      <span>Date:</span>
                      <span
                        className="inline-block w-10 sm:w-14"
                        style={{ borderBottom: `0.9px solid ${C.border}` }}
                      />
                    </span>
                  </div>
                </header>
              )}

              <div className="flex flex-col gap-4 flex-1">
                {page.entries.map((entry) => {
                  const strokeData = strokesByChar[entry.character] ?? null;
                  const metaParts: string[] = [
                    `${entry.strokeCount} ${entry.strokeCount === 1 ? 'stroke' : 'strokes'}`,
                  ];
                  if (entry.jlptLevel) metaParts.push(`JLPT ${entry.jlptLevel}`);
                  const gradeLabel = formatGradeLabel(entry.grade);
                  if (gradeLabel) metaParts.push(gradeLabel);

                  const readingParts: string[] = [];
                  if (entry.onyomi.length > 0) {
                    readingParts.push(`On: ${entry.onyomi.slice(0, 3).join('、')}`);
                  }
                  if (entry.kunyomi.length > 0) {
                    readingParts.push(`Kun: ${entry.kunyomi.slice(0, 3).join('、')}`);
                  }

                  return (
                    <section
                      key={`sheet-entry-${entry.character}`}
                      className="break-inside-avoid flex flex-col gap-1.5"
                    >
                      {/* 1. [KANJI] on left, (meaning, strokes, JLPT, grade) on right */}
                      <div className="flex items-center gap-3.5">
                        <div className="w-[16.6667%] shrink-0">
                          <PracticeCell
                            character={entry.character}
                            strokeData={strokeData}
                            gridStyle={options.gridStyle}
                            isModel
                            standalone
                          />
                        </div>

                        <div className="min-w-0 flex-1 flex flex-col justify-center gap-1">
                          <h3
                            className="font-heading font-bold leading-snug truncate"
                            style={{
                              color: C.ink,
                              fontSize: 'clamp(0.9rem, 1.4vw, 1.25rem)',
                            }}
                          >
                            {entry.meanings.slice(0, 4).join(', ')}
                          </h3>
                          <p
                            className="font-body leading-snug tabular-nums"
                            style={{
                              color: C.muted,
                              fontSize: 'clamp(0.55rem, 0.78vw, 0.76rem)',
                            }}
                          >
                            {metaParts.join(' · ')}
                          </p>
                          {options.showReadings && readingParts.length > 0 && (
                            <p
                              className="font-body truncate leading-snug"
                              style={{
                                color: C.muted,
                                fontSize: 'clamp(0.52rem, 0.74vw, 0.72rem)',
                              }}
                            >
                              {readingParts.join(' · ')}
                            </p>
                          )}
                          {options.showExampleWord && entry.words[0] && (
                            <p
                              className="font-body truncate leading-snug"
                              style={{
                                color: C.muted,
                                fontSize: 'clamp(0.52rem, 0.72vw, 0.7rem)',
                              }}
                            >
                              {`Ex: ${entry.words[0].word} (${entry.words[0].reading}) — ${entry.words[0].meanings[0] ?? ''}`}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* 2. Stroke Order Diagram */}
                      {options.showStrokeOrder &&
                        (strokeData?.paths.length ?? 0) > 0 &&
                        strokeData && (
                          <div className="flex flex-wrap gap-[3px]">
                            {strokeData.paths.map((stroke, stepIdx) => (
                              <div
                                key={`step-${entry.character}-${stroke.id}`}
                                className="w-[4.8%] aspect-square bg-white"
                                style={{
                                  border: `0.7px solid ${C.lightBorder}`,
                                }}
                              >
                                <svg
                                  viewBox="0 0 109 109"
                                  className="w-full h-full p-[8%]"
                                  aria-hidden="true"
                                >
                                  <g
                                    fill="none"
                                    strokeWidth="5.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    {strokeData.paths
                                      .slice(0, stepIdx + 1)
                                      .map((p, idx) => (
                                        <path
                                          key={`step-path-${p.id}`}
                                          d={p.d}
                                          stroke={
                                            idx === stepIdx ? C.vermilion : C.ink
                                          }
                                        />
                                      ))}
                                  </g>
                                </svg>
                              </div>
                            ))}
                          </div>
                        )}

                      {/* 3. Kanji Practice Table (unified, synced single-weight borders) */}
                      <div
                        className="grid gap-0"
                        style={{
                          gridTemplateColumns: `repeat(${options.boxesPerRow}, minmax(0, 1fr))`,
                          borderColor: C.border,
                          borderStyle: 'solid',
                          borderWidth: '0.9px 0 0 0.9px',
                        }}
                      >
                        {Array.from({ length: options.rowsPerKanji }).flatMap(
                          (_, rIdx) =>
                            Array.from({ length: options.boxesPerRow }).map(
                              (__, cIdx) => (
                                <PracticeCell
                                  key={`cell-${entry.character}-${rIdx}-${cIdx}`}
                                  character={entry.character}
                                  strokeData={strokeData}
                                  gridStyle={options.gridStyle}
                                  isModel={rIdx === 0 && cIdx === 0}
                                  isTrace={
                                    rIdx === 0 &&
                                    cIdx > 0 &&
                                    cIdx <= options.traceCount
                                  }
                                />
                              )
                            )
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>

            <footer
              className="flex items-center justify-between pt-1.5 mt-2 shrink-0 font-body"
              style={{
                borderTop: `0.7px solid ${C.lightBorder}`,
                color: C.subtle,
                fontSize: 'clamp(0.48rem, 0.62vw, 0.6rem)',
              }}
            >
              <span>Kanji Go Practice Sheet</span>
              <span className="tabular-nums">
                Page {page.pageIndex + 1} of {pages.length}
              </span>
            </footer>
          </article>
        );
      })}
    </div>
  );
}
