import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import {
  PRACTICE_SHEET_COLORS as C,
  type GridStyle,
  type PracticeSheetOptions,
} from '@/presentation/features/resources/types';
import {
  getSheetLayoutMetrics,
  paginatePracticeSheet,
} from '@/presentation/features/resources/utils/paginatePracticeSheet';

interface PracticeCellProps {
  character?: string;
  strokeData?: KanjiStrokeData | null;
  gridStyle: GridStyle;
  isModel?: boolean;
  isTrace?: boolean;
}

function PracticeCell({
  character,
  strokeData,
  gridStyle,
  isModel = false,
  isTrace = false,
}: PracticeCellProps) {
  return (
    <div
      className="relative aspect-square w-full overflow-hidden"
      style={{
        backgroundColor: isModel ? C.tintBg : C.paper,
        borderColor: isModel ? C.ink : C.border,
        borderStyle: 'solid',
        borderWidth: isModel ? '1.25px' : '0.9px',
      }}
    >
      {gridStyle !== 'blank' && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <line
            x1="50"
            y1="0"
            x2="50"
            y2="100"
            stroke={C.guide}
            strokeWidth="0.9"
            strokeDasharray={gridStyle === 'crosshair' ? '4 3' : '1.2 3'}
          />
          <line
            x1="0"
            y1="50"
            x2="100"
            y2="50"
            stroke={C.guide}
            strokeWidth="0.9"
            strokeDasharray={gridStyle === 'crosshair' ? '4 3' : '1.2 3'}
          />
        </svg>
      )}

      {isModel && character && (
        <span
          className="absolute inset-0 flex items-center justify-center font-kanji leading-none select-none"
          style={{
            color: C.ink,
            fontSize: 'clamp(1.25rem, 2.5vw, 2.5rem)',
          }}
        >
          {character}
        </span>
      )}

      {isTrace &&
        (strokeData?.paths.length ? (
          <svg
            viewBox="0 0 109 109"
            className="absolute inset-0 w-full h-full p-[8%] pointer-events-none"
            aria-hidden="true"
          >
            <g
              fill="none"
              stroke={C.ink}
              strokeOpacity="0.2"
              strokeWidth="5.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {strokeData.paths.map((s) => (
                <path key={`trace-${s.id}`} d={s.d} />
              ))}
            </g>
          </svg>
        ) : (
          character && (
            <span
              className="absolute inset-0 flex items-center justify-center font-kanji leading-none select-none"
              style={{
                color: C.trace,
                fontSize: 'clamp(1.25rem, 2.5vw, 2.5rem)',
              }}
            >
              {character}
            </span>
          )
        ))}
    </div>
  );
}

interface PrintablePracticeSheetProps {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData | null>;
}

export function PrintablePracticeSheet({
  entries,
  options,
  strokesByChar,
}: PrintablePracticeSheetProps) {
  const metrics = getSheetLayoutMetrics(options);
  const pages = paginatePracticeSheet(entries, options);

  return (
    <div id="practice-sheet-print-root" className="flex flex-col gap-6">
      {pages.map((page) => (
        <article
          key={`sheet-page-${page.pageIndex}`}
          className="practice-sheet-page w-full bg-white text-[#1F1D1B] shadow-sm border border-[#E2DDD3] rounded-sm overflow-hidden flex flex-col justify-between"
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

            <div className="flex flex-col gap-3.5 sm:gap-4 flex-1">
              {page.entries.map((entry) => {
                const strokeData = strokesByChar[entry.character] ?? null;
                const readingParts: string[] = [];
                if (entry.onyomi.length > 0) {
                  readingParts.push(`On: ${entry.onyomi.slice(0, 3).join('、')}`);
                }
                if (entry.kunyomi.length > 0) {
                  readingParts.push(`Kun: ${entry.kunyomi.slice(0, 3).join('、')}`);
                }
                if (options.showExampleWord && entry.words[0]) {
                  const w = entry.words[0];
                  readingParts.push(
                    `Ex: ${w.word} (${w.reading}) — ${w.meanings[0] ?? ''}`
                  );
                }

                return (
                  <section
                    key={`sheet-entry-${entry.character}`}
                    className="break-inside-avoid flex flex-col gap-1.5"
                  >
                    {options.showReadings ? (
                      <div
                        className="pb-1"
                        style={{ borderBottom: `0.8px solid ${C.lightBorder}` }}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <h3
                            className="font-heading font-bold leading-snug truncate"
                            style={{
                              color: C.ink,
                              fontSize: 'clamp(0.72rem, 1.05vw, 0.95rem)',
                            }}
                          >
                            {entry.meanings.slice(0, 4).join(', ')}
                          </h3>
                          <span
                            className="font-body whitespace-nowrap shrink-0 tabular-nums"
                            style={{
                              color: C.muted,
                              fontSize: 'clamp(0.5rem, 0.68vw, 0.65rem)',
                            }}
                          >
                            {entry.level ? `JLPT ${entry.level} · ` : ''}
                            {entry.strokes}{' '}
                            {entry.strokes === 1 ? 'stroke' : 'strokes'}
                          </span>
                        </div>
                        {readingParts.length > 0 && (
                          <p
                            className="font-body truncate leading-snug mt-0.5"
                            style={{
                              color: C.muted,
                              fontSize: 'clamp(0.5rem, 0.68vw, 0.65rem)',
                            }}
                          >
                            {readingParts.join(' · ')}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div
                        className="font-body leading-snug"
                        style={{
                          color: C.muted,
                          fontSize: 'clamp(0.5rem, 0.68vw, 0.65rem)',
                        }}
                      >
                        {entry.character} · {entry.meanings[0] ?? ''} ·{' '}
                        {entry.strokes}{' '}
                        {entry.strokes === 1 ? 'stroke' : 'strokes'}
                      </div>
                    )}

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

                    <div className="flex flex-col gap-[3px]">
                      {Array.from({ length: options.rowsPerKanji }).map(
                        (_, rIdx) => (
                          <div
                            key={`row-${entry.character}-${rIdx}`}
                            className="grid"
                            style={{
                              gridTemplateColumns: `repeat(${options.boxesPerRow}, minmax(0, 1fr))`,
                            }}
                          >
                            {Array.from({ length: options.boxesPerRow }).map(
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
                            )}
                          </div>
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
      ))}
    </div>
  );
}
