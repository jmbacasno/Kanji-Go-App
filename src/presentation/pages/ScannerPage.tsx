import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  BookmarkPlus,
  CheckCircle2,
  Eraser,
  ScanText,
  X,
} from 'lucide-react';
import { KanjiStrokePlayer } from '@/presentation/components/KanjiStrokePlayer';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import {
  Button,
  Card,
  CardContent,
  Field,
  FieldLabel,
  InputGroup,
  InputGroupTextarea,
} from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppBootstrap } from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useAddManyToStudyList } from '@/presentation/hooks/useStudyMutations';

const SAMPLE_PASSAGES = [
  {
    label: 'Nature & Travel',
    text: '今日は青空の下で富士山や小川を見ながら花見をしました。日本人の友達と手紙を書いたり、安心してお水を飲んだりしました。',
  },
  {
    label: 'Days & Foundations',
    text: '一月一日の朝、山道を通って綺麗な花を見ました。人の心と空は一つです。金曜日と土曜日も書道を練習します。',
  },
];

export function ScannerPage() {
  const { scannerService } = useAppServices();
  const { hydrated } = useAppBootstrap();
  const { mutateAsync: addManyToStudyList } = useAddManyToStudyList();

  const [inputText, setInputText] = useState<string>(SAMPLE_PASSAGES[0].text);
  const [addedNotice, setAddedNotice] = useState<number | null>(null);
  const [previewChar, setPreviewChar] = useState<string | null>(null);

  const scanQuery = useQuery({
    queryKey: [...queryKeys.scanner, inputText],
    queryFn: () => scannerService.analyzeText(inputText),
    enabled: hydrated,
    placeholderData: keepPreviousData,
  });

  const analysis = scanQuery.data ?? {
    uniqueChars: [],
    inLibraryCount: 0,
    outsideLibrary: [],
    masteredEntries: [],
    unknownItems: [],
    notInStudyListCharacters: [],
    knownPct: 0,
    deckSize: 0,
  };

  const handleAddUnknown = async () => {
    if (analysis.notInStudyListCharacters.length === 0) return;
    const count = analysis.notInStudyListCharacters.length;
    await addManyToStudyList(analysis.notInStudyListCharacters);
    setAddedNotice(count);
  };

  return (
    <div className="space-y-8">
      <header className="border-b border-border pb-5 space-y-1.5">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Japanese Text Scanner
        </h1>
        <p className="text-sm text-muted-foreground">
          Paste any Japanese sentence or article to see how many kanji you already know,
          queue unfamiliar ones, or preview KanjiVG stroke order for any detected kanji.
        </p>
      </header>

      <Card className="py-5 sm:py-6">
        <CardContent className="space-y-4">
          <Field>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel
                htmlFor="scanner-textarea"
                className="text-xs font-medium text-muted-foreground"
              >
                Japanese Text Input
              </FieldLabel>
              <div className="flex flex-wrap items-center gap-2">
                {SAMPLE_PASSAGES.map((sample) => (
                  <Button
                    key={sample.label}
                    variant="outline"
                    size="sm"
                    onPress={() => {
                      setInputText(sample.text);
                      setAddedNotice(null);
                      setPreviewChar(null);
                    }}
                    className="h-8 text-xs whitespace-nowrap shrink-0"
                  >
                    Sample: {sample.label}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() => {
                    setInputText('');
                    setAddedNotice(null);
                    setPreviewChar(null);
                  }}
                  isDisabled={!inputText}
                  className="h-8 text-xs"
                >
                  <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </Button>
              </div>
            </div>

            <InputGroup className="h-auto bg-muted/40">
              <InputGroupTextarea
                id="scanner-textarea"
                rows={4}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  setAddedNotice(null);
                }}
                placeholder="ここに日本語の文章を貼り付けてください..."
                className="p-4 text-base leading-relaxed"
              />
            </InputGroup>
          </Field>
        </CardContent>
      </Card>

      <Card aria-label="Text scan results summary" className="py-0 overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-border">
          <div className="p-4 sm:p-5">
            <div className="text-xs text-muted-foreground">Kanji Known</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#2E7D5B] dark:text-[#57B389]">
              {analysis.knownPct}%
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs text-muted-foreground">Unique Kanji</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-card-foreground">
              {analysis.uniqueChars.length}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs text-muted-foreground">In Your Deck</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#2B4C7E] dark:text-[#6D94CE]">
              {analysis.inLibraryCount}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs text-muted-foreground">Needs Study</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#C83E3B] dark:text-[#F06B68]">
              {analysis.unknownItems.length}
            </div>
          </div>
        </div>
      </Card>

      {analysis.uniqueChars.length === 0 ? (
        <Card className="py-10">
          <CardContent className="text-center space-y-2">
            <ScanText
              className="w-8 h-8 text-muted-foreground mx-auto"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-card-foreground">
              Paste Japanese text above to analyze kanji.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card className="py-5 sm:py-6">
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-card-foreground">
                    Unmastered Kanji in Text ({analysis.unknownItems.length})
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Add unfamiliar kanji from this passage directly to your study list.
                  </p>
                </div>

                <Button
                  isDisabled={analysis.notInStudyListCharacters.length === 0}
                  onPress={() => {
                    void handleAddUnknown();
                  }}
                  className="h-11 px-4 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {analysis.notInStudyListCharacters.length > 0
                      ? `Add ${analysis.notInStudyListCharacters.length} to Study List`
                      : 'All Queued in Study List'}
                  </span>
                </Button>
              </div>

              {addedNotice !== null && (
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#2E7D5B] dark:text-[#57B389]">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Added {addedNotice} kanji to your study list.</span>
                </div>
              )}

              {analysis.unknownItems.length === 0 ? (
                <p className="text-xs text-[#2E7D5B] dark:text-[#57B389]">
                  You have already mastered every library kanji found in this passage.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {analysis.unknownItems.map(({ kanji, status }) => (
                    <Link
                      key={kanji.character}
                      to={`/kanji/${encodeURIComponent(kanji.character)}`}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-muted/40 hover:border-[#2B4C7E] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-display text-3xl font-bold shrink-0">
                          {kanji.character}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {kanji.meanings.join(' / ')}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {[kanji.kunyomi[0], kanji.onyomi[0]]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </div>
                        </div>
                      </div>
                      <StatusIndicator status={status} />
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="py-5">
              <CardContent className="space-y-3">
                <h3 className="font-display text-lg font-bold text-card-foreground">
                  Known (Mastered) ({analysis.masteredEntries.length})
                </h3>
                {analysis.masteredEntries.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No mastered kanji detected in this text yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {analysis.masteredEntries.map((kanji) => (
                      <Link
                        key={kanji.character}
                        to={`/kanji/${encodeURIComponent(kanji.character)}`}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#2E7D5B]/40 bg-[#2E7D5B]/10 text-sm font-medium hover:border-[#2E7D5B] transition-colors"
                      >
                        <span className="font-display text-lg font-bold">
                          {kanji.character}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {kanji.meanings[0]}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="py-5">
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-card-foreground">
                    Outside Starter Deck ({analysis.outsideLibrary.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Click any character to preview its live KanjiVG stroke order.
                  </p>
                </div>
                {analysis.outsideLibrary.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Every kanji in this passage belongs to your {analysis.deckSize}-kanji Joyo deck.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {analysis.outsideLibrary.map((ch) => (
                      <Button
                        key={ch}
                        variant="outline"
                        size="icon"
                        onPress={() => setPreviewChar(ch)}
                        aria-pressed={previewChar === ch}
                        className={`w-11 h-11 font-display text-xl ${
                          previewChar === ch
                            ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#C83E3B] hover:bg-[#C83E3B]/15'
                            : 'bg-muted/40 hover:border-[#2B4C7E]'
                        }`}
                      >
                        {ch}
                      </Button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {previewChar && (
            <Card className="py-5 sm:py-6">
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-xl font-bold text-card-foreground">
                      Live KanjiVG Stroke Preview: {previewChar}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Fetched on demand from KanjiVG CDN and cached locally in Dexie.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onPress={() => setPreviewChar(null)}
                    aria-label="Close stroke preview"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <KanjiStrokePlayer
                  key={`scanner-preview-${previewChar}`}
                  character={previewChar}
                  autoPlay={true}
                />
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
