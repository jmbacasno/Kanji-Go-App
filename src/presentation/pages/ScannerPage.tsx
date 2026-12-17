import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookmarkPlus,
  CheckCircle2,
  Eraser,
  ScanText,
  X,
} from 'lucide-react';
import { extractUniqueKanjiChars, getKanjiRecord } from '@/domain/services/kanjiEngine';
import { KanjiStrokePlayer } from '@/presentation/components/KanjiStrokePlayer';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import { useAppServices } from '@/presentation/hooks/useAppServices';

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
  const { kanjiList, kanjiByCharacter, progress, addManyToStudyList } =
    useAppServices();

  const [inputText, setInputText] = useState<string>(SAMPLE_PASSAGES[0].text);
  const [addedNotice, setAddedNotice] = useState<number | null>(null);
  const [previewChar, setPreviewChar] = useState<string | null>(null);

  const analysis = useMemo(() => {
    const uniqueChars = extractUniqueKanjiChars(inputText);
    const inLibrary = uniqueChars
      .map((ch) => kanjiByCharacter[ch])
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
    const outsideLibrary = uniqueChars.filter((ch) => !kanjiByCharacter[ch]);

    const masteredEntries = inLibrary.filter(
      (entry) => getKanjiRecord(progress, entry.id).status === 'mastered'
    );
    const unknownEntries = inLibrary.filter(
      (entry) => getKanjiRecord(progress, entry.id).status !== 'mastered'
    );
    const notInStudyListIds = unknownEntries
      .filter((entry) => !getKanjiRecord(progress, entry.id).inStudyList)
      .map((entry) => entry.id);

    const knownPct =
      uniqueChars.length > 0
        ? Math.round((masteredEntries.length / uniqueChars.length) * 100)
        : 0;

    return {
      uniqueChars,
      inLibrary,
      outsideLibrary,
      masteredEntries,
      unknownEntries,
      notInStudyListIds,
      knownPct,
    };
  }, [inputText, kanjiByCharacter, progress]);

  const handleAddUnknown = async () => {
    if (analysis.notInStudyListIds.length === 0) return;
    const count = analysis.notInStudyListIds.length;
    await addManyToStudyList(analysis.notInStudyListIds);
    setAddedNotice(count);
  };

  return (
    <div className="space-y-8">
      <header className="border-b border-[#E5E1D8] dark:border-[#2C2A25] pb-5 space-y-1.5">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Japanese Text Scanner
        </h1>
        <p className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
          Paste any Japanese sentence or article to see how many kanji you already know,
          queue unfamiliar ones, or preview KanjiVG stroke order for any detected kanji.
        </p>
      </header>

      <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="scanner-textarea"
            className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]"
          >
            Japanese Text Input
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_PASSAGES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setInputText(sample.text);
                  setAddedNotice(null);
                  setPreviewChar(null);
                }}
                className="h-8 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors whitespace-nowrap shrink-0"
              >
                Sample: {sample.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setInputText('');
                setAddedNotice(null);
                setPreviewChar(null);
              }}
              disabled={!inputText}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] text-xs font-medium disabled:opacity-40 hover:bg-[#FAF8F4] dark:hover:bg-[#22201D] transition-colors"
            >
              <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <textarea
          id="scanner-textarea"
          rows={4}
          value={inputText}
          onChange={(e) => {
            setInputText(e.target.value);
            setAddedNotice(null);
          }}
          placeholder="ここに日本語の文章を貼り付けてください..."
          className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] p-4 text-base leading-relaxed focus:outline-none focus:border-[#2B4C7E]"
        />
      </section>

      <section
        aria-label="Text scan results summary"
        className="grid grid-cols-2 lg:grid-cols-4 border border-[#E5E1D8] dark:border-[#2C2A25] rounded-xl bg-white dark:bg-[#1D1B18] divide-y lg:divide-y-0 lg:divide-x divide-[#E5E1D8] dark:divide-[#2C2A25]"
      >
        <div className="p-4 sm:p-5">
          <div className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            Kanji Known
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#2E7D5B] dark:text-[#57B389]">
            {analysis.knownPct}%
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            Unique Kanji
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {analysis.uniqueChars.length}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            In Your Deck
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#2B4C7E] dark:text-[#6D94CE]">
            {analysis.inLibrary.length}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
            Needs Study
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#C83E3B] dark:text-[#F06B68]">
            {analysis.unknownEntries.length}
          </div>
        </div>
      </section>

      {analysis.uniqueChars.length === 0 ? (
        <div className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-10 text-center space-y-2">
          <ScanText
            className="w-8 h-8 text-[#8C867B] mx-auto"
            aria-hidden="true"
          />
          <p className="text-sm font-medium">
            Paste Japanese text above to analyze kanji.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold">
                  Unmastered Kanji in Text ({analysis.unknownEntries.length})
                </h2>
                <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                  Add unfamiliar kanji from this passage directly to your study list.
                </p>
              </div>

              <button
                type="button"
                disabled={analysis.notInStudyListIds.length === 0}
                onClick={() => {
                  void handleAddUnknown();
                }}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-[#C83E3B] text-xs font-medium text-white hover:bg-[#AE322F] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                <span>
                  {analysis.notInStudyListIds.length > 0
                    ? `Add ${analysis.notInStudyListIds.length} to Study List`
                    : 'All Queued in Study List'}
                </span>
              </button>
            </div>

            {addedNotice !== null && (
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#2E7D5B] dark:text-[#57B389]">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Added {addedNotice} kanji to your study list.</span>
              </div>
            )}

            {analysis.unknownEntries.length === 0 ? (
              <p className="text-xs text-[#2E7D5B] dark:text-[#57B389]">
                You have already mastered every library kanji found in this passage.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {analysis.unknownEntries.map((kanji) => {
                  const rec = getKanjiRecord(progress, kanji.id);
                  return (
                    <Link
                      key={kanji.id}
                      to={`/kanji/${kanji.id}`}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] hover:border-[#2B4C7E] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-display text-3xl font-bold shrink-0">
                          {kanji.character}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {kanji.meanings.join(' / ')}
                          </div>
                          <div className="text-xs text-[#5E5A52] dark:text-[#A39E93] truncate">
                            {[kanji.kunyomi[0], kanji.onyomi[0]]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </div>
                        </div>
                      </div>
                      <StatusIndicator status={rec.status} />
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-lg font-bold">
                Known (Mastered) ({analysis.masteredEntries.length})
              </h3>
              {analysis.masteredEntries.length === 0 ? (
                <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                  No mastered kanji detected in this text yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {analysis.masteredEntries.map((kanji) => (
                    <Link
                      key={kanji.id}
                      to={`/kanji/${kanji.id}`}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#2E7D5B]/40 bg-[#2E7D5B]/10 text-sm font-medium hover:border-[#2E7D5B] transition-colors"
                    >
                      <span className="font-display text-lg font-bold">
                        {kanji.character}
                      </span>
                      <span className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                        {kanji.meanings[0]}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 space-y-3">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold">
                  Outside Starter Deck ({analysis.outsideLibrary.length})
                </h3>
                <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                  Click any character to preview its live KanjiVG stroke order.
                </p>
              </div>
              {analysis.outsideLibrary.length === 0 ? (
                <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                  Every kanji in this passage belongs to your {kanjiList.length}-kanji Joyo deck.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {analysis.outsideLibrary.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setPreviewChar(ch)}
                      aria-pressed={previewChar === ch}
                      className={`inline-flex items-center justify-center w-11 h-11 rounded-lg border font-display text-xl transition-colors ${
                        previewChar === ch
                          ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#C83E3B]'
                          : 'border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] hover:border-[#2B4C7E]'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {previewChar && (
            <section className="bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-bold">
                    Live KanjiVG Stroke Preview: {previewChar}
                  </h3>
                  <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                    Fetched on demand from KanjiVG CDN and cached locally in Dexie.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewChar(null)}
                  aria-label="Close stroke preview"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E5E1D8] dark:border-[#2C2A25]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <KanjiStrokePlayer
                key={`scanner-preview-${previewChar}`}
                character={previewChar}
                autoPlay={true}
              />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
