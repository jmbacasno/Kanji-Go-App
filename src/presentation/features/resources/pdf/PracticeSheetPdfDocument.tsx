import {
  Circle,
  Document,
  G,
  Line,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
} from '@react-pdf/renderer';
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

const MM_TO_PT = 72 / 25.4;
const pt = (mm: number) => mm * MM_TO_PT;

// Symmetric dash segments starting from center (50) so the midpoint is always a crisp + cross
const CROSS_DASH_SEGMENTS: ReadonlyArray<readonly [number, number]> = [
  [5, 9],
  [12, 16],
  [19, 23],
  [26, 30],
  [33, 37],
  [40, 44],
  [47, 50],
];

const DOT_OFFSETS = [5, 10, 15, 20, 25, 30, 35, 40, 45] as const;

const BORDER_PT = 0.72;
const GUIDE_STROKE_W = 0.9;

const styles = StyleSheet.create({
  page: {
    backgroundColor: C.paper,
    color: C.ink,
    fontFamily: 'Zen Maru Gothic',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  body: {
    flexDirection: 'column',
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderBottomWidth: 1.2,
    borderBottomColor: C.ink,
    paddingBottom: pt(2),
    marginBottom: pt(3.2),
  },
  headerTitle: {
    fontFamily: 'Zen Old Mincho',
    fontWeight: 700,
    fontSize: pt(5.8),
    color: C.ink,
    maxWidth: '58%',
  },
  headerFields: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: pt(4),
  },
  headerFieldGroup: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: pt(1.2),
  },
  headerFieldLabel: {
    fontFamily: 'Zen Maru Gothic',
    fontSize: pt(2.6),
    color: C.muted,
  },
  headerLineName: {
    width: pt(30),
    borderBottomWidth: 0.65,
    borderBottomColor: C.border,
    marginBottom: pt(0.3),
  },
  headerLineDate: {
    width: pt(20),
    borderBottomWidth: 0.65,
    borderBottomColor: C.border,
    marginBottom: pt(0.3),
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 0.55,
    borderTopColor: C.lightBorder,
    paddingTop: pt(1.6),
  },
  footerText: {
    fontFamily: 'Zen Maru Gothic',
    fontSize: pt(2.35),
    color: C.subtle,
  },
  kanjiInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: pt(4.5),
  },
  kanjiMetaColumn: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'column',
    justifyContent: 'center',
    gap: pt(1.2),
  },
  meaningText: {
    fontFamily: 'Zen Old Mincho',
    fontWeight: 700,
    fontSize: pt(5.1),
    color: C.ink,
    lineHeight: 1.15,
  },
  metaLine: {
    fontFamily: 'Zen Maru Gothic',
    fontWeight: 500,
    fontSize: pt(3.0),
    color: C.muted,
    lineHeight: 1.25,
  },
  readingLine: {
    fontFamily: 'Zen Maru Gothic',
    fontWeight: 400,
    fontSize: pt(2.85),
    color: C.muted,
    lineHeight: 1.25,
  },
  exampleLine: {
    fontFamily: 'Zen Maru Gothic',
    fontWeight: 400,
    fontSize: pt(2.75),
    color: C.muted,
    lineHeight: 1.25,
  },
  strokeStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tableRow: {
    flexDirection: 'row',
  },
});

function PdfGuideLines({ gridStyle }: { gridStyle: GridStyle }) {
  if (gridStyle === 'blank') return null;

  if (gridStyle === 'crosshair') {
    return (
      <Svg
        viewBox="0 0 100 100"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
        }}
      >
        <G stroke={C.guide} strokeWidth={GUIDE_STROKE_W}>
          {/* Exact centered + cross */}
          <Line x1={48} y1={50} x2={52} y2={50} />
          <Line x1={50} y1={48} x2={50} y2={52} />
          {CROSS_DASH_SEGMENTS.map(([from, to]) => (
            <G key={`seg-${from}`}>
              <Line x1={50} y1={50 - from} x2={50} y2={50 - to} />
              <Line x1={50} y1={50 + from} x2={50} y2={50 + to} />
              <Line x1={50 - from} y1={50} x2={50 - to} y2={50} />
              <Line x1={50 + from} y1={50} x2={50 + to} y2={50} />
            </G>
          ))}
        </G>
      </Svg>
    );
  }

  return (
    <Svg
      viewBox="0 0 100 100"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
      }}
    >
      <G fill={C.guide}>
        <Circle cx={50} cy={50} r={0.85} />
        {DOT_OFFSETS.map((d) => (
          <G key={`dot-${d}`}>
            <Circle cx={50} cy={50 - d} r={0.85} />
            <Circle cx={50} cy={50 + d} r={0.85} />
            <Circle cx={50 - d} cy={50} r={0.85} />
            <Circle cx={50 + d} cy={50} r={0.85} />
          </G>
        ))}
      </G>
    </Svg>
  );
}

interface PdfPracticeCellProps {
  sizePt: number;
  character?: string;
  strokeData?: KanjiStrokeData | null;
  gridStyle: GridStyle;
  isModel?: boolean;
  isTrace?: boolean;
  standalone?: boolean;
  useKleeFallbackFont?: boolean;
}

function PdfPracticeCell({
  sizePt,
  character,
  strokeData,
  gridStyle,
  isModel = false,
  isTrace = false,
  standalone = false,
  useKleeFallbackFont = false,
}: PdfPracticeCellProps) {
  const showKanjiVG =
    (isModel || isTrace) && Boolean(strokeData?.paths.length);
  const showFallbackText =
    (isModel || isTrace) && !strokeData?.paths.length && Boolean(character);
  const padPt = sizePt * 0.08;
  const innerPt = sizePt * 0.84;
  const fallbackFontSize = innerPt * (96 / 109);

  return (
    <View
      style={{
        position: 'relative',
        width: sizePt,
        height: sizePt,
        backgroundColor: isModel ? C.tintBg : C.paper,
        borderColor: C.border,
        borderStyle: 'solid',
        borderTopWidth: standalone ? BORDER_PT : 0,
        borderLeftWidth: standalone ? BORDER_PT : 0,
        borderRightWidth: BORDER_PT,
        borderBottomWidth: BORDER_PT,
      }}
    >
      <PdfGuideLines gridStyle={gridStyle} />

      {showKanjiVG && strokeData && (
        <View
          style={{
            position: 'absolute',
            top: padPt,
            left: padPt,
            width: innerPt,
            height: innerPt,
          }}
        >
          <Svg viewBox="0 0 109 109" style={{ width: '100%', height: '100%' }}>
            <G
              fill="none"
              stroke={C.ink}
              strokeOpacity={isModel ? 1 : 0.2}
              strokeWidth={5.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {strokeData.paths.map((s) => (
                <Path key={`${isModel ? 'm' : 't'}-${s.id}`} d={s.d} />
              ))}
            </G>
          </Svg>
        </View>
      )}

      {showFallbackText && character && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: sizePt,
            height: sizePt,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontFamily: useKleeFallbackFont ? 'Klee One' : 'Zen Old Mincho',
              fontSize: fallbackFontSize,
              lineHeight: 1,
              color: isModel ? C.ink : C.trace,
            }}
          >
            {character}
          </Text>
        </View>
      )}
    </View>
  );
}

export interface PracticeSheetPdfDocumentProps {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData | null>;
  kleeFallbackLoaded: boolean;
}

export function PracticeSheetPdfDocument({
  entries,
  options,
  strokesByChar,
  kleeFallbackLoaded,
}: PracticeSheetPdfDocumentProps) {
  const metrics = getSheetLayoutMetrics(options);
  const pages = paginatePracticeSheet(entries, options);
  const pageSize = options.paperSize === 'a4' ? 'A4' : 'LETTER';

  const cellSizePt = pt(metrics.cellSize);
  const headerBoxPt = pt(metrics.headerKanjiBoxSize);
  const strokeBoxPt = pt(metrics.strokeBoxSize);
  const strokeGapPt = pt(metrics.strokeBoxGap);
  const tableWidthPt = cellSizePt * options.boxesPerRow;

  return (
    <Document
      title={options.title.trim() || 'Kanji Practice Sheet'}
      author="Kanji Go"
    >
      {pages.map((page) => (
        <Page
          key={`pdf-page-${page.pageIndex}`}
          size={pageSize}
          style={[
            styles.page,
            {
              paddingTop: pt(metrics.marginTop),
              paddingBottom: pt(metrics.marginBottom),
              paddingHorizontal: pt(metrics.marginX),
            },
          ]}
        >
          <View style={styles.body}>
            {page.isFirstPage && (
              <View style={styles.header}>
                <Text style={styles.headerTitle}>
                  {options.title.trim() || 'Kanji Practice Sheet'}
                </Text>
                <View style={styles.headerFields}>
                  <View style={styles.headerFieldGroup}>
                    <Text style={styles.headerFieldLabel}>Name:</Text>
                    <View style={styles.headerLineName} />
                  </View>
                  <View style={styles.headerFieldGroup}>
                    <Text style={styles.headerFieldLabel}>Date:</Text>
                    <View style={styles.headerLineDate} />
                  </View>
                </View>
              </View>
            )}

            <View style={{ flexDirection: 'column', gap: pt(metrics.blockGap) }}>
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
                  readingParts.push(
                    `On: ${entry.onyomi.slice(0, 3).join('、')}`
                  );
                }
                if (entry.kunyomi.length > 0) {
                  readingParts.push(
                    `Kun: ${entry.kunyomi.slice(0, 3).join('、')}`
                  );
                }

                return (
                  <View
                    key={`pdf-entry-${entry.character}`}
                    wrap={false}
                    style={{ flexDirection: 'column', gap: pt(2.2) }}
                  >
                    {/* 1. [KANJI] on left, (meaning, strokes, JLPT, grade) on right */}
                    <View style={styles.kanjiInfoRow}>
                      <PdfPracticeCell
                        sizePt={headerBoxPt}
                        character={entry.character}
                        strokeData={strokeData}
                        gridStyle={options.gridStyle}
                        isModel
                        standalone
                        useKleeFallbackFont={kleeFallbackLoaded}
                      />

                      <View style={styles.kanjiMetaColumn}>
                        <Text style={styles.meaningText}>
                          {entry.meanings.slice(0, 4).join(', ')}
                        </Text>
                        <Text style={styles.metaLine}>
                          {metaParts.join(' · ')}
                        </Text>
                        {options.showReadings && readingParts.length > 0 && (
                          <Text style={styles.readingLine}>
                            {readingParts.join(' · ')}
                          </Text>
                        )}
                        {options.showExampleWord && entry.words[0] && (
                          <Text style={styles.exampleLine}>
                            {`Ex: ${entry.words[0].word} (${entry.words[0].reading}) — ${entry.words[0].meanings[0] ?? ''}`}
                          </Text>
                        )}
                      </View>
                    </View>

                    {/* 2. Stroke Order Diagram */}
                    {options.showStrokeOrder &&
                      (strokeData?.paths.length ?? 0) > 0 &&
                      strokeData && (
                        <View
                          style={[
                            styles.strokeStrip,
                            {
                              gap: strokeGapPt,
                            },
                          ]}
                        >
                          {strokeData.paths.map((stroke, stepIdx) => (
                            <View
                              key={`pdf-step-${entry.character}-${stroke.id}`}
                              style={{
                                width: strokeBoxPt,
                                height: strokeBoxPt,
                                padding: strokeBoxPt * 0.08,
                                backgroundColor: C.paper,
                                borderWidth: 0.55,
                                borderColor: C.lightBorder,
                                borderStyle: 'solid',
                              }}
                            >
                              <Svg
                                viewBox="0 0 109 109"
                                style={{ width: '100%', height: '100%' }}
                              >
                                <G
                                  fill="none"
                                  strokeWidth={5.8}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  {strokeData.paths
                                    .slice(0, stepIdx + 1)
                                    .map((p, idx) => (
                                      <Path
                                        key={`pdf-sp-${p.id}`}
                                        d={p.d}
                                        stroke={
                                          idx === stepIdx ? C.vermilion : C.ink
                                        }
                                      />
                                    ))}
                                </G>
                              </Svg>
                            </View>
                          ))}
                        </View>
                      )}

                    {/* 3. Kanji Practice Table (unified single-weight borders) */}
                    <View
                      style={{
                        width: tableWidthPt + BORDER_PT,
                        borderTopWidth: BORDER_PT,
                        borderLeftWidth: BORDER_PT,
                        borderColor: C.border,
                        borderStyle: 'solid',
                      }}
                    >
                      {Array.from({ length: options.rowsPerKanji }).map(
                        (_, rIdx) => (
                          <View
                            key={`pdf-row-${entry.character}-${rIdx}`}
                            style={styles.tableRow}
                          >
                            {Array.from({ length: options.boxesPerRow }).map(
                              (__, cIdx) => (
                                <PdfPracticeCell
                                  key={`pdf-cell-${entry.character}-${rIdx}-${cIdx}`}
                                  sizePt={cellSizePt}
                                  character={entry.character}
                                  strokeData={strokeData}
                                  gridStyle={options.gridStyle}
                                  isModel={rIdx === 0 && cIdx === 0}
                                  isTrace={
                                    rIdx === 0 &&
                                    cIdx > 0 &&
                                    cIdx <= options.traceCount
                                  }
                                  useKleeFallbackFont={kleeFallbackLoaded}
                                />
                              )
                            )}
                          </View>
                        )
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.footer} fixed>
            <Text style={styles.footerText}>Kanji Go Practice Sheet</Text>
            <Text style={styles.footerText}>
              {`Page ${page.pageIndex + 1} of ${pages.length}`}
            </Text>
          </View>
        </Page>
      ))}
    </Document>
  );
}
