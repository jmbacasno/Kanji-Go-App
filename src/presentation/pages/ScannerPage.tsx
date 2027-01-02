import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  BookmarkPlus,
  CheckCircle2,
  Eraser,
  ScanText,
} from 'lucide-react';
import {
  tokenizeScannerText,
  type ScannerJlptKey,
} from '@/application/services/ScannerService';
import { KanjiLink } from '@/presentation/components/KanjiLink';
import {
  Button,
  Card,
  CardContent,
  Field,
  FieldLabel,
  Textarea,
} from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppBootstrap } from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useAddManyToStudyList } from '@/presentation/hooks/useStudyMutations';
import { cn } from '@/presentation/utils/cn';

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

const JLPT_BUCKETS: readonly {
  key: ScannerJlptKey;
  label: string;
  barClass: string;
  highlightClass: string;
}[] = [
  {
    key: 'N5',
    label: 'N5',
    barClass: 'bg-[#2E7D5B] dark:bg-[#49A57C]',
    highlightClass:
      'bg-[#2E7D5B]/15 text-[#1E563E] hover:bg-[#2E7D5B]/25 dark:bg-[#49A57C]/20 dark:text-[#86DAB4] dark:hover:bg-[#49A57C]/30',
  },
  {
    key: 'N4',
    label: 'N4',
    barClass: 'bg-[#236B8E] dark:bg-[#5BA8CC]',
    highlightClass:
      'bg-[#236B8E]/15 text-[#184B63] hover:bg-[#236B8E]/25 dark:bg-[#5BA8CC]/20 dark:text-[#96D0EC] dark:hover:bg-[#5BA8CC]/30',
  },
  {
    key: 'N3',
    label: 'N3',
    barClass: 'bg-[#B7791F] dark:bg-[#E0A74B]',
    highlightClass:
      'bg-[#B7791F]/16 text-[#744A0E] hover:bg-[#B7791F]/26 dark:bg-[#E0A74B]/20 dark:text-[#F4CB83] dark:hover:bg-[#E0A74B]/30',
  },
  {
    key: 'N2',
    label: 'N2',
    barClass: 'bg-[#C05621] dark:bg-[#E68253]',
    highlightClass:
      'bg-[#C05621]/15 text-[#863813] hover:bg-[#C05621]/25 dark:bg-[#E68253]/20 dark:text-[#F6B18F] dark:hover:bg-[#E68253]/30',
  },
  {
    key: 'N1',
    label: 'N1',
    barClass: 'bg-[#A92F25] dark:bg-[#E06C62]',
    highlightClass:
      'bg-[#A92F25]/15 text-[#7A1E17] hover:bg-[#A92F25]/25 dark:bg-[#E06C62]/20 dark:text-[#F3A7A0] dark:hover:bg-[#E06C62]/30',
  },
  {
    key: 'none',
    label: 'Others',
    barClass: 'bg-zinc-400 dark:bg-zinc-500',
    highlightClass:
      'bg-zinc-200/90 text-zinc-700 dark:bg-zinc-700/70 dark:text-zinc-200',
  },
];

const JLPT_STYLE_MAP: Record<ScannerJlptKey, (typeof JLPT_BUCKETS)[number]> =
  Object.fromEntries(JLPT_BUCKETS.map((b) => [b.key, b])) as Record<
    ScannerJlptKey,
    (typeof JLPT_BUCKETS)[number]
  >;

export function ScannerPage() {
  const { scannerService } = useAppServices();
  const { hydrated } = useAppBootstrap();
  const { mutateAsync: addManyToStudyList } = useAddManyToStudyList();

  const [inputText, setInputText] = useState<string>(SAMPLE_PASSAGES[0].text);
  const [submittedText, setSubmittedText] = useState<string | null>(null);
  const [addedNotice, setAddedNotice] = useState<number | null>(null);

  const scanQuery = useQuery({
    queryKey: [...queryKeys.scanner, submittedText],
    queryFn: () => scannerService.analyzeText(submittedText ?? ''),
    enabled: hydrated && submittedText !== null,
    placeholderData: keepPreviousData,
  });

  const analysis = scanQuery.data ?? null;

  const segments = useMemo(
    () => (submittedText !== null ? tokenizeScannerText(submittedText) : []),
    [submittedText]
  );

  const handleScan = () => {
    if (!inputText.trim()) return;
    setSubmittedText(inputText);
    setAddedNotice(null);
  };

  const handleClear = () => {
    setInputText('');
    setSubmittedText(null);
    setAddedNotice(null);
  };

  const handleAddUnknown = async () => {
    if (!analysis || analysis.notInStudyListCharacters.length === 0) return;
    const count = analysis.notInStudyListCharacters.length;
    await addManyToStudyList(analysis.notInStudyListCharacters);
    setAddedNotice(count);
  };

  const totalUnique = analysis?.uniqueChars.length ?? 0;

  return (
    <div className="space-y-8">
      <header className="border-b border-outline-subtle pb-5 space-y-1.5">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Japanese Text Scanner
        </h1>
        <p className="text-base text-on-surface-subtle">
          Paste any Japanese sentence or passage and scan it to inspect kanji by JLPT
          level, track mastered and unmastered characters, and open kanji details directly.
        </p>
      </header>

      <Card className="py-5 sm:py-6">
        <CardContent className="space-y-4">
          <Field>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel
                htmlFor="scanner-textarea"
                className="text-sm font-medium text-on-surface-subtle"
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
                    }}
                    className="h-8 text-sm whitespace-nowrap shrink-0"
                  >
                    Sample: {sample.label}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onPress={handleClear}
                  isDisabled={!inputText && submittedText === null}
                  className="h-8 text-sm"
                >
                  <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </Button>
              </div>
            </div>

            <Textarea
              id="scanner-textarea"
              rows={4}
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                setAddedNotice(null);
              }}
              placeholder="ここに日本語の文章を貼り付けてください..."
              className="bg-surface-high/40 p-4 text-base leading-relaxed resize-none"
            />
          </Field>

          <div className="flex justify-end">
            <Button
              size="lg"
              isDisabled={!inputText.trim() || !hydrated}
              onPress={handleScan}
              className="px-6 whitespace-nowrap"
            >
              <ScanText className="w-4 h-4" aria-hidden="true" />
              <span>Scan Text</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {submittedText !== null && analysis !== null && (
        totalUnique === 0 ? (
          <Card className="py-10">
            <CardContent className="text-center space-y-2">
              <ScanText
                className="w-8 h-8 text-on-surface-subtle mx-auto"
                aria-hidden="true"
              />
              <p className="text-base font-medium text-on-surface">
                No kanji characters were found in the scanned text.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card className="py-5 sm:py-6">
              <CardContent className="space-y-4">
                <h2 className="font-display text-xl font-bold text-on-surface">
                  Result
                </h2>

                <div
                  className="rounded-xl bg-surface-high/35 px-4 py-4 sm:px-5 sm:py-5 font-kanji text-xl sm:text-2xl leading-[2.1] text-on-surface whitespace-pre-wrap break-words"
                  aria-label="Highlighted scanned text"
                >
                  {segments.map((seg, idx) => {
                    if (seg.kind === 'text') {
                      return <span key={idx}>{seg.value}</span>;
                    }

                    const info = analysis.charMap[seg.value];
                    const jlptKey: ScannerJlptKey = info?.jlptLevel ?? 'none';
                    const style = JLPT_STYLE_MAP[jlptKey];
                    const labelDetail =
                      jlptKey === 'none' ? 'Others' : `JLPT ${jlptKey}`;
                    const tooltip = info?.primaryMeaning
                      ? `${seg.value} · ${labelDetail} · ${info.primaryMeaning}`
                      : `${seg.value} · ${labelDetail}`;

                    const baseHighlightClass = cn(
                      'inline-block rounded-md px-0.5 mx-[1px] leading-[1.35]',
                      style.highlightClass
                    );

                    if (info?.inLibrary) {
                      return (
                        <KanjiLink
                          key={idx}
                          character={seg.value}
                          title={tooltip}
                          aria-label={tooltip}
                          className={cn(
                            baseHighlightClass,
                            'transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring'
                          )}
                        >
                          {seg.value}
                        </KanjiLink>
                      );
                    }

                    return (
                      <span
                        key={idx}
                        title={tooltip}
                        className={baseHighlightClass}
                      >
                        {seg.value}
                      </span>
                    );
                  })}
                </div>

                <div
                  className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm"
                  aria-label="Kanji count by JLPT level"
                >
                  <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span className="text-on-surface-subtle">All</span>
                    <span className="font-mono font-semibold tabular-nums text-on-surface">
                      {totalUnique}
                    </span>
                  </div>
                  {JLPT_BUCKETS.map((bucket) => {
                    const count = analysis.jlptCounts[bucket.key];
                    return (
                      <div
                        key={bucket.key}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'size-2 rounded-xs shrink-0',
                            bucket.barClass
                          )}
                        />
                        <span className="text-on-surface-subtle">
                          {bucket.label}
                        </span>
                        <span
                          className={cn(
                            'font-mono font-semibold tabular-nums',
                            count > 0
                              ? 'text-on-surface'
                              : 'text-on-surface-subtle/60'
                          )}
                        >
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="py-5 sm:py-6">
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-on-surface">
                      Unmastered Kanji ({analysis.unknownItems.length})
                    </h2>
                    <p className="text-sm text-on-surface-subtle">
                      Click a tile to open its details, or queue them for study.
                    </p>
                  </div>

                  <Button
                    isDisabled={analysis.notInStudyListCharacters.length === 0}
                    onPress={() => {
                      void handleAddUnknown();
                    }}
                    className="h-10 px-4 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-sm font-medium whitespace-nowrap shrink-0"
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
                  <div className="inline-flex items-center gap-2 text-sm font-medium text-success">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Added {addedNotice} kanji to your study list.</span>
                  </div>
                )}

                {analysis.unknownItems.length === 0 ? (
                  <p className="text-sm text-success">
                    You have already mastered every library kanji found in this text.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {analysis.unknownItems.map(({ kanji, status }) => (
                      <KanjiLink
                        key={kanji.character}
                        character={kanji.character}
                        aria-label={`${kanji.character}, ${kanji.meanings[0] ?? ''}, ${status}`}
                        title={`${kanji.character} · ${kanji.meanings[0] ?? ''}`}
                        className="flex size-13 sm:size-14 items-center justify-center rounded-lg border border-outline-subtle bg-surface font-kanji text-3xl font-bold leading-none text-on-surface hover:border-info hover:bg-surface-high/50 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {kanji.character}
                      </KanjiLink>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="py-5 sm:py-6">
              <CardContent className="space-y-4">
                <h2 className="font-display text-lg font-bold text-on-surface">
                  Mastered Kanji ({analysis.masteredEntries.length})
                </h2>

                {analysis.masteredEntries.length === 0 ? (
                  <p className="text-sm text-on-surface-subtle">
                    No mastered kanji detected in this text yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {analysis.masteredEntries.map((kanji) => (
                      <KanjiLink
                        key={kanji.character}
                        character={kanji.character}
                        aria-label={`${kanji.character}, ${kanji.meanings[0] ?? ''}, mastered`}
                        title={`${kanji.character} · ${kanji.meanings[0] ?? ''}`}
                        className="flex size-13 sm:size-14 items-center justify-center rounded-lg border border-success/40 bg-success/10 font-kanji text-3xl font-bold leading-none text-success hover:border-success hover:bg-success/15 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {kanji.character}
                      </KanjiLink>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )
      )}
    </div>
  );
}
