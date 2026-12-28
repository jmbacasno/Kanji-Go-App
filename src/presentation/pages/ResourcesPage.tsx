import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  Printer,
  Sparkles,
} from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import {
  Button,
  Card,
  CardContent,
  toast,
} from '@/presentation/components/ui/primitives';
import {
  useKanjiListQuery,
  useProgressMapQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { KanjiPickerPanel } from '@/presentation/features/resources/components/KanjiPickerPanel';
import { PrintablePracticeSheet } from '@/presentation/features/resources/components/PrintablePracticeSheet';
import { SheetOptionsPanel } from '@/presentation/features/resources/components/SheetOptionsPanel';
import {
  DEFAULT_PRACTICE_SHEET_OPTIONS,
  PAPER_DIMENSIONS,
  type PracticeSheetOptions,
} from '@/presentation/features/resources/types';
import { generatePracticeSheetPdf } from '@/presentation/features/resources/utils/generatePracticeSheetPdf';
import { paginatePracticeSheet } from '@/presentation/features/resources/utils/paginatePracticeSheet';

const STARTER_KANJI = ['日', '月', '水', '火', '木'];

export function ResourcesPage() {
  const [searchParams] = useSearchParams();
  const { strokeService } = useAppServices();
  const { kanjiList, isLoading: kanjiLoading } = useKanjiListQuery();
  const { progress } = useProgressMapQuery();

  const [selectedChars, setSelectedChars] = useState<string[]>(() => {
    const initialParam = searchParams.get('kanji')?.trim();
    if (!initialParam) return STARTER_KANJI;
    const chars = Array.from(
      new Set(
        initialParam
          .split(',')
          .flatMap((part) => [...part.trim()])
          .filter(Boolean)
      )
    );
    return chars.length > 0 ? chars : STARTER_KANJI;
  });
  const [options, setOptions] = useState<PracticeSheetOptions>(
    DEFAULT_PRACTICE_SHEET_OPTIONS
  );
  const [strokesByChar, setStrokesByChar] = useState<
    Record<string, KanjiStrokeData | null>
  >({});
  const [isExporting, setIsExporting] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);

  const kanjiByChar = useMemo(() => {
    const map = new Map<string, KanjiEntry>();
    for (const entry of kanjiList) {
      map.set(entry.character, entry);
    }
    return map;
  }, [kanjiList]);

  const selectedEntries = useMemo(
    () =>
      selectedChars
        .map((ch) => kanjiByChar.get(ch))
        .filter((k): k is KanjiEntry => Boolean(k)),
    [selectedChars, kanjiByChar]
  );

  const studyListChars = useMemo(
    () =>
      kanjiList
        .filter((k) => progress[k.character]?.inStudyList)
        .map((k) => k.character),
    [kanjiList, progress]
  );

  const pages = useMemo(
    () => paginatePracticeSheet(selectedEntries, options),
    [selectedEntries, options]
  );

  const safePageIndex =
    pages.length === 0 ? 0 : Math.min(currentPage, pages.length - 1);

  const missingStrokeChars = useMemo(
    () => selectedChars.filter((ch) => !(ch in strokesByChar)),
    [selectedChars, strokesByChar]
  );
  const isLoadingStrokes = missingStrokeChars.length > 0;

  // Fetch KanjiVG stroke data on demand for selected kanji (cached in IndexedDB by StrokeService)
  useEffect(() => {
    if (missingStrokeChars.length === 0) return;

    let cancelled = false;

    void Promise.all(
      missingStrokeChars.map(async (ch) => {
        try {
          const data = await strokeService.getStrokes(ch);
          return [ch, data] as const;
        } catch {
          return [ch, null] as const;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      setStrokesByChar((prev) => {
        const next = { ...prev };
        for (const [ch, data] of results) {
          next[ch] = data;
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [missingStrokeChars, strokeService]);

  const handleToggleChar = useCallback((character: string) => {
    setSelectedChars((prev) =>
      prev.includes(character)
        ? prev.filter((c) => c !== character)
        : [...prev, character]
    );
  }, []);

  const handleAddChars = useCallback((characters: string[]) => {
    setSelectedChars((prev) => {
      const seen = new Set(prev);
      const added: string[] = [];
      for (const ch of characters) {
        if (!seen.has(ch)) {
          seen.add(ch);
          added.push(ch);
        }
      }
      return added.length > 0 ? [...prev, ...added] : prev;
    });
  }, []);

  const handleRemoveChar = useCallback((character: string) => {
    setSelectedChars((prev) => prev.filter((c) => c !== character));
  }, []);

  const handleMoveChar = useCallback((index: number, direction: -1 | 1) => {
    setSelectedChars((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setSelectedChars([]);
  }, []);

  const handleOptionChange = useCallback(
    <K extends keyof PracticeSheetOptions>(
      key: K,
      value: PracticeSheetOptions[K]
    ) => {
      setOptions((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const ensureAllStrokesLoaded = useCallback(async () => {
    const missing = selectedEntries
      .map((e) => e.character)
      .filter((ch) => !(ch in strokesByChar));
    if (missing.length === 0) return strokesByChar;

    const fetched = await Promise.all(
      missing.map(async (ch) => {
        try {
          return [ch, await strokeService.getStrokes(ch)] as const;
        } catch {
          return [ch, null] as const;
        }
      })
    );

    const merged = { ...strokesByChar };
    for (const [ch, data] of fetched) {
      merged[ch] = data;
    }
    setStrokesByChar(merged);
    return merged;
  }, [selectedEntries, strokesByChar, strokeService]);

  const handleDownloadPdf = useCallback(async () => {
    if (selectedEntries.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const resolvedStrokes = await ensureAllStrokesLoaded();
      await generatePracticeSheetPdf({
        entries: selectedEntries,
        options,
        strokesByChar: resolvedStrokes,
      });
      toast.success('Practice sheet PDF downloaded.');
    } catch {
      toast.error('Could not generate the PDF. Please try printing instead.');
    } finally {
      setIsExporting(false);
    }
  }, [selectedEntries, isExporting, ensureAllStrokesLoaded, options]);

  const handlePrint = useCallback(async () => {
    if (selectedEntries.length === 0) return;
    await ensureAllStrokesLoaded();
    window.print();
  }, [selectedEntries.length, ensureAllStrokesLoaded]);

  const paperDim = PAPER_DIMENSIONS[options.paperSize];

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Dynamic @page size rule so browser Print / Save as PDF matches selected paper size */}
      <style>{`@media print { @page { size: ${paperDim.cssSize}; margin: 0; } }`}</style>

      <header className="print:hidden flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground text-balance">
            Resources
          </h1>
          <p className="text-sm text-muted-foreground">
            Build printable kanji writing practice sheets with stroke order and tracing guides.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="lg"
            isDisabled={selectedEntries.length === 0 || isExporting}
            onPress={() => {
              void handlePrint();
            }}
            className="min-h-[44px] px-4 text-sm font-medium"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print</span>
          </Button>
          <Button
            size="lg"
            isDisabled={selectedEntries.length === 0 || isExporting}
            onPress={() => {
              void handleDownloadPdf();
            }}
            className="min-h-[44px] px-5 text-sm font-semibold bg-[#A92F25] hover:bg-[#8E261E] text-white"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isExporting ? 'Generating…' : 'Download PDF'}</span>
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="print:hidden lg:col-span-5 space-y-5">
          <Card className="py-5">
            <CardContent>
              {kanjiLoading ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  Loading kanji library…
                </div>
              ) : (
                <KanjiPickerPanel
                  kanjiList={kanjiList}
                  progress={progress}
                  selectedChars={selectedChars}
                  onToggleChar={handleToggleChar}
                  onAddChars={handleAddChars}
                  onRemoveChar={handleRemoveChar}
                  onMoveChar={handleMoveChar}
                  onClearAll={handleClearAll}
                />
              )}
            </CardContent>
          </Card>

          <Card className="py-5">
            <CardContent>
              <SheetOptionsPanel
                options={options}
                onChange={handleOptionChange}
              />
            </CardContent>
          </Card>
        </div>

        {/* Live Paper Preview & Print Output Column */}
        <div className="lg:col-span-7 space-y-3">
          <div className="print:hidden flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-medium text-foreground">Live preview</span>
              <span aria-hidden="true">·</span>
              <span>{paperDim.label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {pages.length} {pages.length === 1 ? 'page' : 'pages'}
              </span>
              {isLoadingStrokes && options.showStrokeOrder && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                    <span>Loading strokes…</span>
                  </span>
                </>
              )}
            </div>

            {pages.length > 1 && (
              <div
                className="flex items-center gap-1"
                aria-label="Preview pagination"
              >
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous page"
                  isDisabled={safePageIndex <= 0}
                  onPress={() => setCurrentPage((p) => Math.max(0, p - 1))}
                  className="size-8"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </Button>
                <span className="font-mono text-xs font-medium tabular-nums text-foreground px-2 whitespace-nowrap">
                  {safePageIndex + 1} / {pages.length}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next page"
                  isDisabled={safePageIndex >= pages.length - 1}
                  onPress={() =>
                    setCurrentPage((p) =>
                      Math.min(pages.length - 1, p + 1)
                    )
                  }
                  className="size-8"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>

          {selectedEntries.length === 0 ? (
            <Card className="print:hidden py-14">
              <CardContent className="flex flex-col items-center justify-center text-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
                  <FileText className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-sm">
                  <h2 className="font-heading text-lg font-bold text-foreground">
                    No kanji selected yet
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Choose kanji on the left to preview and print your practice sheet.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Button
                    variant="outline"
                    onPress={() => handleAddChars(STARTER_KANJI)}
                    className="min-h-[40px] px-4 text-sm font-medium"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Load starter set (5)</span>
                  </Button>
                  {studyListChars.length > 0 && (
                    <Button
                      variant="outline"
                      onPress={() => handleAddChars(studyListChars)}
                      className="min-h-[40px] px-4 text-sm font-medium"
                    >
                      <Bookmark className="w-4 h-4" aria-hidden="true" />
                      <span>Add study list ({studyListChars.length})</span>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <PrintablePracticeSheet
              entries={selectedEntries}
              options={options}
              strokesByChar={strokesByChar}
              activePageIndex={safePageIndex}
            />
          )}
        </div>
      </div>
    </div>
  );
}
