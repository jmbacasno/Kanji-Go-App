import type { ReactElement } from 'react';
import type { DocumentProps } from '@react-pdf/renderer';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import type { PracticeSheetOptions } from '@/presentation/features/resources/types';
import { sanitizePdfFilename } from '@/presentation/features/resources/utils/paginatePracticeSheet';

const FONT_URLS = {
  zenMaruRegular:
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/zenmarugothic/ZenMaruGothic-Regular.ttf',
  zenMaruMedium:
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/zenmarugothic/ZenMaruGothic-Medium.ttf',
  zenOldMinchoBold:
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/zenoldmincho/ZenOldMincho-Bold.ttf',
  kleeOneRegular:
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/kleeone/KleeOne-Regular.ttf',
} as const;

let baseFontsRegistered = false;
let kleeFontRegistered = false;

function registerFonts(
  Font: typeof import('@react-pdf/renderer').Font,
  needsKleeFallback: boolean
) {
  if (!baseFontsRegistered) {
    Font.register({
      family: 'Zen Maru Gothic',
      fonts: [
        { src: FONT_URLS.zenMaruRegular, fontWeight: 400 },
        { src: FONT_URLS.zenMaruMedium, fontWeight: 500 },
      ],
    });

    Font.register({
      family: 'Zen Old Mincho',
      fonts: [{ src: FONT_URLS.zenOldMinchoBold, fontWeight: 700 }],
    });

    // Avoid weird automatic hyphenation across English meanings and Japanese readings
    Font.registerHyphenationCallback((word) => [word]);
    baseFontsRegistered = true;
  }

  if (needsKleeFallback && !kleeFontRegistered) {
    Font.register({
      family: 'Klee One',
      fonts: [{ src: FONT_URLS.kleeOneRegular, fontWeight: 400 }],
    });
    kleeFontRegistered = true;
  }
}

export async function loadPracticeSheetPdfRuntime(
  needsKleeFallback: boolean
) {
  const [
    { createElement },
    { Font, PDFViewer, pdf },
    { PracticeSheetPdfDocument },
  ] = await Promise.all([
    import('react'),
    import('@react-pdf/renderer'),
    import('@/presentation/features/resources/pdf/PracticeSheetPdfDocument'),
  ]);

  registerFonts(Font, needsKleeFallback);

  return {
    createElement,
    PDFViewer,
    pdf,
    PracticeSheetPdfDocument,
    kleeFallbackLoaded: kleeFontRegistered,
  };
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

  const needsKleeFallback = entries.some(
    (entry) => !(strokesByChar[entry.character]?.paths.length ?? 0)
  );

  // Lazy-load @react-pdf/renderer and the document component only when exporting
  const { createElement, pdf, PracticeSheetPdfDocument, kleeFallbackLoaded } =
    await loadPracticeSheetPdfRuntime(needsKleeFallback);

  const documentElement = createElement(PracticeSheetPdfDocument, {
    entries,
    options,
    strokesByChar,
    kleeFallbackLoaded,
  }) as unknown as ReactElement<DocumentProps>;

  const blob = await pdf(documentElement).toBlob();

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizePdfFilename(options.title);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
