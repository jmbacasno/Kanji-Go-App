import { jsPDF } from 'jspdf';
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
  sanitizePdfFilename,
} from '@/presentation/features/resources/utils/paginatePracticeSheet';

const PX_PER_MM = 9.5; // ~241 DPI: crisp print output with compact file size
const FONT_KANJI = "'Klee One', serif";
const FONT_HEADING = "'Zen Old Mincho', serif";
const FONT_BODY = "'Zen Maru Gothic', system-ui, sans-serif";

function drawPracticeCellGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  gridStyle: GridStyle,
  isModel = false
) {
  ctx.save();
  ctx.fillStyle = isModel ? C.tintBg : C.paper;
  ctx.fillRect(x, y, size, size);

  if (gridStyle !== 'blank') {
    ctx.strokeStyle = C.guide;
    ctx.lineWidth = 0.25 * PX_PER_MM;
    if (gridStyle === 'crosshair') {
      ctx.setLineDash([1.1 * PX_PER_MM, 0.9 * PX_PER_MM]);
    } else {
      ctx.setLineDash([0.35 * PX_PER_MM, 0.9 * PX_PER_MM]);
    }
    ctx.beginPath();
    ctx.moveTo(x + size / 2, y);
    ctx.lineTo(x + size / 2, y + size);
    ctx.moveTo(x, y + size / 2);
    ctx.lineTo(x + size, y + size / 2);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  ctx.strokeStyle = isModel ? C.ink : C.border;
  ctx.lineWidth = (isModel ? 0.35 : 0.28) * PX_PER_MM;
  ctx.strokeRect(x, y, size, size);
  ctx.restore();
}

function drawKanjiVGPaths(
  ctx: CanvasRenderingContext2D,
  strokeData: KanjiStrokeData,
  x: number,
  y: number,
  size: number,
  upToIndex: number,
  highlightLast: boolean,
  alpha = 1
) {
  const pad = size * 0.08;
  const inner = size - pad * 2;
  const scale = inner / 109;

  ctx.save();
  ctx.translate(x + pad, y + pad);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = highlightLast ? 5.8 : 5.2;
  ctx.globalAlpha = alpha;

  const end = Math.min(upToIndex, strokeData.paths.length);
  for (let i = 0; i < end; i += 1) {
    const stroke = strokeData.paths[i];
    if (!stroke) continue;
    const isLatest = highlightLast && i === end - 1;
    ctx.strokeStyle = isLatest ? C.vermilion : C.ink;
    try {
      ctx.stroke(new Path2D(stroke.d));
    } catch {
      // Ignore malformed path segments defensively
    }
  }

  ctx.restore();
}

function drawGlyphText(
  ctx: CanvasRenderingContext2D,
  character: string,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `400 ${size * 0.72}px ${FONT_KANJI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(character, x + size / 2, y + size / 2 + size * 0.03);
  ctx.restore();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result.trimEnd()}…`;
}

export interface GeneratePracticeSheetPdfInput {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData | null>;
}

export async function generatePracticeSheetPdf({
  entries,
  options,
  strokesByChar,
}: GeneratePracticeSheetPdfInput): Promise<void> {
  if (entries.length === 0) return;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness promise rejects
    }
  }

  const metrics = getSheetLayoutMetrics(options);
  const pages = paginatePracticeSheet(entries, options);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: options.paperSize,
    compress: true,
  });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(metrics.widthMm * PX_PER_MM);
  canvas.height = Math.round(metrics.heightMm * PX_PER_MM);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for PDF rendering.');
  }

  const mm = (val: number) => val * PX_PER_MM;

  for (let p = 0; p < pages.length; p += 1) {
    const page = pages[p];
    if (p > 0) {
      doc.addPage(options.paperSize, 'portrait');
    }

    // White sheet background
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let cursorY = metrics.marginTop;

    if (page.isFirstPage) {
      const titleText = options.title.trim() || 'Kanji Practice Sheet';
      ctx.fillStyle = C.ink;
      ctx.font = `700 ${mm(6.4)}px ${FONT_HEADING}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(
        truncateText(ctx, titleText, mm(metrics.contentWidth * 0.56)),
        mm(metrics.marginX),
        mm(cursorY + 6.8)
      );

      // Name & Date blanks on the right
      const fieldY = mm(cursorY + 6.6);
      const rightEdge = mm(metrics.marginX + metrics.contentWidth);
      ctx.fillStyle = C.muted;
      ctx.font = `400 ${mm(2.8)}px ${FONT_BODY}`;
      ctx.textAlign = 'left';

      const dateLabel = 'Date:';
      const nameLabel = 'Name:';
      const dateLineW = mm(24);
      const nameLineW = mm(34);
      const gapBetweenFields = mm(5);

      const dateLineEnd = rightEdge;
      const dateLineStart = dateLineEnd - dateLineW;
      const dateLabelX = dateLineStart - ctx.measureText(dateLabel).width - mm(1.5);
      const nameLineEnd = dateLabelX - gapBetweenFields;
      const nameLineStart = nameLineEnd - nameLineW;
      const nameLabelX = nameLineStart - ctx.measureText(nameLabel).width - mm(1.5);

      ctx.fillText(nameLabel, nameLabelX, fieldY);
      ctx.fillText(dateLabel, dateLabelX, fieldY);

      ctx.strokeStyle = C.border;
      ctx.lineWidth = mm(0.24);
      ctx.beginPath();
      ctx.moveTo(nameLineStart, fieldY + mm(0.8));
      ctx.lineTo(nameLineEnd, fieldY + mm(0.8));
      ctx.moveTo(dateLineStart, fieldY + mm(0.8));
      ctx.lineTo(dateLineEnd, fieldY + mm(0.8));
      ctx.stroke();

      // Quiet bottom rule under header
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = mm(0.45);
      ctx.beginPath();
      ctx.moveTo(mm(metrics.marginX), mm(cursorY + 10.8));
      ctx.lineTo(rightEdge, mm(cursorY + 10.8));
      ctx.stroke();

      cursorY += metrics.headerHeight;
    }

    for (const entry of page.entries) {
      const strokeData = strokesByChar[entry.character] ?? null;
      const leftX = metrics.marginX;

      if (options.showReadings) {
        const meanings = entry.meanings.slice(0, 4).join(', ');
        const metaParts: string[] = [];
        if (entry.level) metaParts.push(`JLPT ${entry.level}`);
        metaParts.push(`${entry.strokes} ${entry.strokes === 1 ? 'stroke' : 'strokes'}`);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        // Left: meaning title
        ctx.fillStyle = C.ink;
        ctx.font = `700 ${mm(4.2)}px ${FONT_HEADING}`;
        ctx.fillText(
          truncateText(ctx, meanings, mm(metrics.contentWidth * 0.62)),
          mm(leftX),
          mm(cursorY + 4.4)
        );

        // Right: level + stroke count
        ctx.fillStyle = C.muted;
        ctx.font = `500 ${mm(2.7)}px ${FONT_BODY}`;
        ctx.textAlign = 'right';
        ctx.fillText(
          metaParts.join('  ·  '),
          mm(leftX + metrics.contentWidth),
          mm(cursorY + 4.1)
        );

        // Second line: On / Kun readings + optional example word
        const readingSegments: string[] = [];
        if (entry.onyomi.length > 0) {
          readingSegments.push(`On: ${entry.onyomi.slice(0, 3).join('、')}`);
        }
        if (entry.kunyomi.length > 0) {
          readingSegments.push(`Kun: ${entry.kunyomi.slice(0, 3).join('、')}`);
        }
        if (options.showExampleWord && entry.words[0]) {
          const w = entry.words[0];
          readingSegments.push(
            `Ex: ${w.word} (${w.reading}) — ${w.meanings[0] ?? ''}`
          );
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = C.muted;
        ctx.font = `400 ${mm(2.75)}px ${FONT_BODY}`;
        ctx.fillText(
          truncateText(ctx, readingSegments.join('   ·   '), mm(metrics.contentWidth)),
          mm(leftX),
          mm(cursorY + 9.2)
        );

        // Hairline divider
        ctx.strokeStyle = C.lightBorder;
        ctx.lineWidth = mm(0.25);
        ctx.beginPath();
        ctx.moveTo(mm(leftX), mm(cursorY + 11.8));
        ctx.lineTo(mm(leftX + metrics.contentWidth), mm(cursorY + 11.8));
        ctx.stroke();

        cursorY += metrics.metaHeight;
      } else {
        // Minimal label row
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = C.muted;
        ctx.font = `500 ${mm(2.8)}px ${FONT_BODY}`;
        ctx.fillText(
          `${entry.character}  ·  ${entry.meanings[0] ?? ''}  ·  ${entry.strokes} strokes`,
          mm(leftX),
          mm(cursorY + 4.2)
        );
        cursorY += 7.5;
      }

      // Stroke order step strip
      if (options.showStrokeOrder && entry.strokes > 0 && strokeData?.paths.length) {
        const total = strokeData.paths.length;
        for (let i = 0; i < total; i += 1) {
          const row = Math.floor(i / metrics.strokeStepsPerRow);
          const col = i % metrics.strokeStepsPerRow;
          const bx = leftX + col * (metrics.strokeBoxSize + metrics.strokeBoxGap);
          const by = cursorY + row * (metrics.strokeBoxSize + metrics.strokeBoxGap);

          ctx.save();
          ctx.fillStyle = C.paper;
          ctx.fillRect(mm(bx), mm(by), mm(metrics.strokeBoxSize), mm(metrics.strokeBoxSize));
          ctx.strokeStyle = C.lightBorder;
          ctx.lineWidth = mm(0.22);
          ctx.strokeRect(mm(bx), mm(by), mm(metrics.strokeBoxSize), mm(metrics.strokeBoxSize));
          ctx.restore();

          drawKanjiVGPaths(
            ctx,
            strokeData,
            mm(bx),
            mm(by),
            mm(metrics.strokeBoxSize),
            i + 1,
            true,
            1
          );
        }

        const strokeRows = Math.ceil(total / metrics.strokeStepsPerRow);
        cursorY +=
          strokeRows * metrics.strokeBoxSize +
          Math.max(0, strokeRows - 1) * metrics.strokeBoxGap +
          3.2;
      } else if (options.showStrokeOrder && entry.strokes > 0) {
        // Reserve consistent space if stroke data failed to load
        cursorY += 3.2;
      }

      // Writing practice grid rows
      for (let r = 0; r < options.rowsPerKanji; r += 1) {
        for (let c = 0; c < options.boxesPerRow; c += 1) {
          const cx = leftX + c * metrics.cellSize;
          const cy = cursorY;
          const isModel = r === 0 && c === 0;
          const isTrace =
            r === 0 && c > 0 && c <= options.traceCount;

          drawPracticeCellGrid(
            ctx,
            mm(cx),
            mm(cy),
            mm(metrics.cellSize),
            options.gridStyle,
            isModel
          );

          if (isModel) {
            drawGlyphText(
              ctx,
              entry.character,
              mm(cx),
              mm(cy),
              mm(metrics.cellSize),
              C.ink
            );
          } else if (isTrace) {
            if (strokeData?.paths.length) {
              drawKanjiVGPaths(
                ctx,
                strokeData,
                mm(cx),
                mm(cy),
                mm(metrics.cellSize),
                strokeData.paths.length,
                false,
                0.2
              );
            } else {
              drawGlyphText(
                ctx,
                entry.character,
                mm(cx),
                mm(cy),
                mm(metrics.cellSize),
                C.trace
              );
            }
          }
        }
        cursorY += metrics.cellSize + (r < options.rowsPerKanji - 1 ? metrics.rowGap : 0);
      }

      cursorY += metrics.blockGap;
    }

    // Quiet footer
    const footerY = metrics.heightMm - metrics.marginBottom + 1.5;
    ctx.strokeStyle = C.lightBorder;
    ctx.lineWidth = mm(0.2);
    ctx.beginPath();
    ctx.moveTo(mm(metrics.marginX), mm(footerY - 3.6));
    ctx.lineTo(mm(metrics.marginX + metrics.contentWidth), mm(footerY - 3.6));
    ctx.stroke();

    ctx.fillStyle = C.subtle;
    ctx.font = `400 ${mm(2.4)}px ${FONT_BODY}`;
    ctx.textAlign = 'left';
    ctx.fillText('Kanji Go Practice Sheet', mm(metrics.marginX), mm(footerY));
    ctx.textAlign = 'right';
    ctx.fillText(
      `Page ${p + 1} of ${pages.length}`,
      mm(metrics.marginX + metrics.contentWidth),
      mm(footerY)
    );

    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    doc.addImage(imgData, 'JPEG', 0, 0, metrics.widthMm, metrics.heightMm);
  }

  doc.save(sanitizePdfFilename(options.title));
}
