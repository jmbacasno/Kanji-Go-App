import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, SlidersHorizontal } from 'lucide-react';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import { Button, buttonVariants } from '@/presentation/components/ui/primitives';
import { useKanjiListQuery } from '@/presentation/hooks/useAppData';
import { useStrokes } from '@/presentation/hooks/useStrokes';
import {
  DEFAULT_PRACTICE_SHEET_OPTIONS,
  type PracticeSheetOptions,
} from '@/presentation/features/resources/types';
import { loadPracticeSheetPdfRuntime } from '@/presentation/features/resources/utils/generatePracticeSheetPdf';
import { cn } from '@/presentation/utils/cn';

type PdfRuntime = Awaited<ReturnType<typeof loadPracticeSheetPdfRuntime>>;

interface PdfRuntimeState {
  needsKleeFallback: boolean;
  runtime: PdfRuntime | null;
  error: string | null;
}

export function KanjiPracticeSheetPage() {
  const { character: rawCharacter } = useParams<{ character: string }>();
  const character = rawCharacter ? decodeURIComponent(rawCharacter) : '';
  const location = useLocation();
  const navigate = useNavigate();

  const { kanjiList, isLoading: kanjiLoading } = useKanjiListQuery();
  const kanji = useMemo(
    () => kanjiList.find((item) => item.character === character) ?? null,
    [kanjiList, character]
  );

  const strokeQuery = useStrokes(kanji?.character);
  const strokeSettled = Boolean(kanji) && !strokeQuery.isPending;
  const needsKleeFallback =
    strokeSettled && !(strokeQuery.data?.paths.length ?? 0);

  const [runtimeState, setRuntimeState] = useState<PdfRuntimeState | null>(
    null
  );
  const [retryToken, setRetryToken] = useState(0);

  // Lock page scrolling behind the fullscreen PDF viewer
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Load @react-pdf/renderer and fonts only once stroke lookup finishes
  // so the Klee One fallback font is fetched only when needed.
  useEffect(() => {
    if (!strokeSettled) return;

    let cancelled = false;

    void loadPracticeSheetPdfRuntime(needsKleeFallback)
      .then((runtime) => {
        if (cancelled) return;
        setRuntimeState({
          needsKleeFallback,
          runtime,
          error: null,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setRuntimeState({
          needsKleeFallback,
          runtime: null,
          error: 'Could not load the PDF viewer. Please try again.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [strokeSettled, needsKleeFallback, retryToken]);

  const handleBack = () => {
    const historyIdx =
      (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIdx > 0) {
      navigate(-1);
      return;
    }
    if (kanji) {
      navigate(`/kanji/${encodeURIComponent(kanji.character)}`, {
        replace: true,
        state: location.state,
      });
      return;
    }
    navigate('/library', { replace: true });
  };

  const sheetOptions = useMemo<PracticeSheetOptions>(
    () => ({
      ...DEFAULT_PRACTICE_SHEET_OPTIONS,
      title: kanji ? `${kanji.character} Practice Sheet` : 'Practice Sheet',
      rowsPerKanji: 3,
    }),
    [kanji]
  );

  const singleEntries = useMemo(() => (kanji ? [kanji] : []), [kanji]);

  const strokesByChar = useMemo<Record<string, KanjiStrokeData | null>>(() => {
    if (!kanji) return {};
    return { [kanji.character]: strokeQuery.data ?? null };
  }, [kanji, strokeQuery.data]);

  const activeRuntime =
    runtimeState &&
    (!needsKleeFallback || runtimeState.needsKleeFallback)
      ? runtimeState.runtime
      : null;

  const activeError =
    runtimeState &&
    runtimeState.needsKleeFallback === needsKleeFallback &&
    runtimeState.error
      ? runtimeState.error
      : null;

  const PdfViewer = activeRuntime?.PDFViewer;
  const PdfDocument = activeRuntime?.PracticeSheetPdfDocument;

  return (
    <div className="fixed inset-0 z-[45] flex flex-col bg-background">
      <header className="h-14 shrink-0 border-b border-border bg-background px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            onPress={handleBack}
            className="h-9 px-2 text-sm font-medium text-muted-foreground hover:text-foreground shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </Button>

          <div className="h-5 w-px bg-border shrink-0" aria-hidden="true" />

          <h1 className="flex items-baseline gap-2 min-w-0 truncate">
            {kanji && (
              <span className="font-display text-lg font-bold text-foreground shrink-0">
                {kanji.character}
              </span>
            )}
            <span className="text-sm font-medium text-muted-foreground truncate">
              Practice Sheet PDF
            </span>
          </h1>
        </div>

        {kanji && (
          <Link
            to={`/resources?kanji=${encodeURIComponent(kanji.character)}`}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'h-9 px-3 text-xs font-medium shrink-0'
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Customize</span>
          </Link>
        )}
      </header>

      <main className="flex-1 min-h-0 bg-muted/30 flex flex-col">
        {!kanjiLoading && !kanji ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-sm font-medium text-foreground">
              Kanji not found
            </p>
            <Link
              to="/library"
              className={cn(buttonVariants({ variant: 'outline' }), 'h-10')}
            >
              Back to Library
            </Link>
          </div>
        ) : activeError ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-sm text-muted-foreground max-w-sm">
              {activeError}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onPress={() => {
                  setRuntimeState(null);
                  setRetryToken((prev) => prev + 1);
                }}
              >
                Try again
              </Button>
              <Button variant="ghost" onPress={handleBack}>
                Back to kanji
              </Button>
            </div>
          </div>
        ) : !kanji || !strokeSettled || !PdfViewer || !PdfDocument || !activeRuntime ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <Loader2
              className="w-6 h-6 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-sm text-muted-foreground">
              Preparing practice sheet PDF…
            </p>
          </div>
        ) : (
          <PdfViewer
            key={`${kanji.character}-${activeRuntime.kleeFallbackLoaded ? 'klee' : 'base'}`}
            width="100%"
            height="100%"
            showToolbar
            className="w-full h-full border-0"
          >
            <PdfDocument
              entries={singleEntries}
              options={sheetOptions}
              strokesByChar={strokesByChar}
              kleeFallbackLoaded={activeRuntime.kleeFallbackLoaded}
            />
          </PdfViewer>
        )}
      </main>
    </div>
  );
}
