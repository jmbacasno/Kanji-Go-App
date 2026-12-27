import { jsPDF } from 'jspdf';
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
  sanitizePdfFilename,
} from '@/presentation/features/resources/utils/paginatePracticeSheet';

const PX_PER_MM = 9.5; // ~241 DPI: crisp print output with compact file size
const FONT_KANJI = "'Klee One', serif";
const FONT_HEADING = "'Zen Old Mincho', serif";
const FONT_BODY = "'Zen Maru Gothic', system-ui, sans-serif";

function drawPracticeCellFillAndGuide(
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

  if (gridStyle === 'crosshair') {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const dash = 1.1 * PX_PER_MM;
    const gap = 0.9 * PX_PER_MM;
    ctx.strokeStyle = C.guide;
    ctx.lineWidth = 0.24 * PX_PER_MM;
    ctx.setLineDash([dash, gap]);
    ctx.lineDashOffset = dash / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, y);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, y + size);
    ctx.moveTo(cx, cy);
    ctx.lineTo(x, cy);
    ctx.moveTo(cx, cy);
    ctx.lineTo(x + size, cy);
    ctx.stroke();
  } else if (gridStyle === 'dotted') {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const step = size / 20;
    const radius = Math.max(0.14 * PX_PER_MM, size * 0.0085);
    ctx.fillStyle = C.guide;
    const drawDot = (dx: number, dy: number) => {
      ctx.beginPath();
      ctx.arc(dx, dy, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    drawDot(cx, cy);
    for (let i = 1; i <= 9; i += 1) {
      const d = i * step;
      drawDot(cx, cy - d);
      drawDot(cx, cy + d);
      drawDot(cx - d, cy);
      drawDot(cx + d, cy);
    }
  }

  ctx.restore();
}

function drawUnifiedTableBorders(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rows: number,
  cols: number,
  cellSize: number
) {
  ctx.save();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 0.28 * PX_PER_MM;
  ctx.setLineDash([]);
  ctx.beginPath();

  const totalW = cols * cellSize;
  const totalH = rows * cellSize;

  for (let r = 0; r <= rows; r += 1) {
    const ly = y + r * cellSize;
    ctx.moveTo(x, ly);
    ctx.lineTo(x + totalW, ly);
  }
  for (let c = 0; c <= cols; c += 1) {
    const lx = x + c * cellSize;
    ctx.moveTo(lx, y);
    ctx.lineTo(lx, y + totalH);
  }

  ctx.stroke();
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
      const boxSize = metrics.headerKanjiBoxSize;

      // 1. Header: [KANJI] on left, (meaning, strokes, JLPT, grade + readings/example) on right
      drawPracticeCellFillAndGuide(
        ctx,
        mm(leftX),
        mm(cursorY),
        mm(boxSize),
        options.gridStyle,
        true
      );
      if (strokeData?.paths.length) {
        drawKanjiVGPaths(
          ctx,
          strokeData,
          mm(leftX),
          mm(cursorY),
          mm(boxSize),
          strokeData.paths.length,
          false,
          1
        );
      } else {
        drawGlyphText(
          ctx,
          entry.character,
          mm(leftX),
          mm(cursorY),
          mm(boxSize),
          C.ink
        );
      }
      ctx.save();
      ctx.strokeStyle = C.border;
      ctx.lineWidth = mm(0.28);
      ctx.strokeRect(mm(leftX), mm(cursorY), mm(boxSize), mm(boxSize));
      ctx.restore();

      const infoX = leftX + boxSize + 5;
      const infoMaxW = metrics.contentWidth - boxSize - 5;

      const meanings = entry.meanings.slice(0, 4).join(', ');
      const metaParts: string[] = [
        `${entry.strokes} ${entry.strokes === 1 ? 'stroke' : 'strokes'}`,
      ];
      if (entry.level) metaParts.push(`JLPT ${entry.level}`);
      const gradeLabel = formatGradeLabel(entry.grade);
      if (gradeLabel) metaParts.push(gradeLabel);

      const hasReadingsLine =
        options.showReadings &&
        (entry.onyomi.length > 0 || entry.kunyomi.length > 0);
      const hasExampleLine =
        options.showExampleWord && Boolean(entry.words[0]);
      const lineCount = 2 + (hasReadingsLine ? 1 : 0) + (hasExampleLine ? 1 : 0);
      const lineStep = 5.2;
      const totalBlockTextH = 5.4 + (lineCount - 1) * lineStep;
      let textY = cursorY + (boxSize - totalBlockTextH) / 2 + 4.4;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      // Meaning
      ctx.fillStyle = C.ink;
      ctx.font = `700 ${mm(5.4)}px ${FONT_HEADING}`;
      ctx.fillText(
        truncateText(ctx, meanings, mm(infoMaxW)),
        mm(infoX),
        mm(textY)
      );
      textY += lineStep;

      // Strokes · JLPT · Grade
      ctx.fillStyle = C.muted;
      ctx.font = `500 ${mm(3.15)}px ${FONT_BODY}`;
      ctx.fillText(
        truncateText(ctx, metaParts.join('  ·  '), mm(infoMaxW)),
        mm(infoX),
        mm(textY)
      );
      textY += lineStep;

      // Optional readings + example word
      if (hasReadingsLine) {
        const readingSegments: string[] = [];
        if (entry.onyomi.length > 0) {
          readingSegments.push(`On: ${entry.onyomi.slice(0, 3).join('、')}`);
        }
        if (entry.kunyomi.length > 0) {
          readingSegments.push(`Kun: ${entry.kunyomi.slice(0, 3).join('、')}`);
        }
        ctx.fillStyle = C.muted;
        ctx.font = `400 ${mm(3.0)}px ${FONT_BODY}`;
        ctx.fillText(
          truncateText(ctx, readingSegments.join('   ·   '), mm(infoMaxW)),
          mm(infoX),
          mm(textY)
        );
        textY += lineStep;
      }

      if (hasExampleLine && entry.words[0]) {
        const w = entry.words[0];
        const exampleText = `Ex: ${w.word} (${w.reading}) — ${w.meanings[0] ?? ''}`;
        ctx.fillStyle = C.muted;
        ctx.font = `400 ${mm(2.9)}px ${FONT_BODY}`;
        ctx.fillText(
          truncateText(ctx, exampleText, mm(infoMaxW)),
          mm(infoX),
          mm(textY)
        );
      }

      cursorY += metrics.metaHeight;

      // 2. Stroke order diagram strip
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
          2.5;
      } else if (options.showStrokeOrder && entry.strokes > 0) {
        cursorY += 2.5;
      }

      // 3. Kanji practice table (unified, synced borders — zero gaps or double seams)
      const tableTopY = cursorY;
      for (let r = 0; r < options.rowsPerKanji; r += 1) {
        for (let c = 0; c < options.boxesPerRow; c += 1) {
          const cx = leftX + c * metrics.cellSize;
          const cy = tableTopY + r * metrics.cellSize;
          const isModel = r === 0 && c === 0;
          const isTrace = r === 0 && c > 0 && c <= options.traceCount;

          drawPracticeCellFillAndGuide(
            ctx,
            mm(cx),
            mm(cy),
            mm(metrics.cellSize),
            options.gridStyle,
            isModel
          );

          if (isModel) {
            if (strokeData?.paths.length) {
              drawKanjiVGPaths(
                ctx,
                strokeData,
                mm(cx),
                mm(cy),
                mm(metrics.cellSize),
                strokeData.paths.length,
                false,
                1
              );
            } else {
              drawGlyphText(
                ctx,
                entry.character,
                mm(cx),
                mm(cy),
                mm(metrics.cellSize),
                C.ink
              );
            }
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
      }

      drawUnifiedTableBorders(
        ctx,
        mm(leftX),
        mm(tableTopY),
        options.rowsPerKanji,
        options.boxesPerRow,
        mm(metrics.cellSize)
      );

      cursorY = tableTopY + options.rowsPerKanji * metrics.cellSize + metrics.blockGap;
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
