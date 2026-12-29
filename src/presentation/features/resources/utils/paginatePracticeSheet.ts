import type { KanjiEntry } from '@/domain/entities/kanji';
import {
  PAPER_DIMENSIONS,
  type PracticeSheetOptions,
} from '@/presentation/features/resources/types';

export interface SheetLayoutMetrics {
  widthMm: number;
  heightMm: number;
  marginX: number;
  marginTop: number;
  marginBottom: number;
  footerHeight: number;
  headerHeight: number;
  contentWidth: number;
  headerKanjiBoxSize: number;
  cellSize: number;
  rowGap: number;
  blockGap: number;
  metaHeight: number;
  strokeBoxSize: number;
  strokeBoxGap: number;
  strokeStepsPerRow: number;
}

export interface PracticeSheetPage {
  pageIndex: number;
  isFirstPage: boolean;
  entries: KanjiEntry[];
}

export function formatGradeLabel(grade: number): string | null {
  if (grade >= 1 && grade <= 6) return `Grade ${grade}`;
  if (grade === 8) return 'Secondary';
  if (grade === 9) return 'Jinmeiyō';
  return null;
}

export function getSheetLayoutMetrics(
  options: PracticeSheetOptions
): SheetLayoutMetrics {
  const { widthMm, heightMm } = PAPER_DIMENSIONS[options.paperSize];
  const marginX = 14;
  const marginTop = 13;
  const marginBottom = 12;
  const footerHeight = 7;
  const headerHeight = 16;
  const contentWidth = widthMm - marginX * 2;
  const headerKanjiBoxSize = contentWidth / 6;
  const cellSize = contentWidth / options.boxesPerRow;
  const rowGap = 0;
  const blockGap = 7;
  const metaHeight = headerKanjiBoxSize + 3;
  const strokeBoxSize = 9.2;
  const strokeBoxGap = 1.2;
  const strokeStepsPerRow = Math.max(
    1,
    Math.floor((contentWidth + strokeBoxGap) / (strokeBoxSize + strokeBoxGap))
  );

  return {
    widthMm,
    heightMm,
    marginX,
    marginTop,
    marginBottom,
    footerHeight,
    headerHeight,
    contentWidth,
    headerKanjiBoxSize,
    cellSize,
    rowGap,
    blockGap,
    metaHeight,
    strokeBoxSize,
    strokeBoxGap,
    strokeStepsPerRow,
  };
}

export function estimateKanjiBlockHeight(
  entry: KanjiEntry,
  options: PracticeSheetOptions,
  metrics: SheetLayoutMetrics
): number {
  const strokeCount = entry.strokeCount;
  const strokeRows =
    options.showStrokeOrder && strokeCount > 0
      ? Math.ceil(strokeCount / metrics.strokeStepsPerRow)
      : 0;
  const strokeStripHeight =
    strokeRows > 0
      ? strokeRows * metrics.strokeBoxSize +
        Math.max(0, strokeRows - 1) * metrics.strokeBoxGap +
        2.5
      : 0;
  const gridHeight = options.rowsPerKanji * metrics.cellSize;

  return metrics.metaHeight + strokeStripHeight + gridHeight;
}

export function paginatePracticeSheet(
  entries: KanjiEntry[],
  options: PracticeSheetOptions
): PracticeSheetPage[] {
  if (entries.length === 0) return [];

  const metrics = getSheetLayoutMetrics(options);
  const usableFirstPageHeight =
    metrics.heightMm -
    metrics.marginTop -
    metrics.marginBottom -
    metrics.footerHeight -
    metrics.headerHeight;
  const usableOtherPageHeight =
    metrics.heightMm -
    metrics.marginTop -
    metrics.marginBottom -
    metrics.footerHeight;

  const pages: PracticeSheetPage[] = [];
  let currentEntries: KanjiEntry[] = [];
  let usedHeight = 0;

  for (const entry of entries) {
    const blockHeight = estimateKanjiBlockHeight(entry, options, metrics);
    const isFirstPage = pages.length === 0;
    const maxHeight = isFirstPage ? usableFirstPageHeight : usableOtherPageHeight;
    const gap = currentEntries.length > 0 ? metrics.blockGap : 0;

    if (currentEntries.length > 0 && usedHeight + gap + blockHeight > maxHeight) {
      pages.push({
        pageIndex: pages.length,
        isFirstPage,
        entries: currentEntries,
      });
      currentEntries = [entry];
      usedHeight = blockHeight;
    } else {
      currentEntries.push(entry);
      usedHeight += gap + blockHeight;
    }
  }

  if (currentEntries.length > 0) {
    pages.push({
      pageIndex: pages.length,
      isFirstPage: pages.length === 0,
      entries: currentEntries,
    });
  }

  return pages;
}

export function sanitizePdfFilename(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-_]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  return `${base || 'kanji-practice-sheet'}.pdf`;
}
