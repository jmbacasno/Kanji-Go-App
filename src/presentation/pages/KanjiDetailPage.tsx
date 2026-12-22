import { useState, type ComponentType } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  CircleDashed,
  PenLine,
} from 'lucide-react';
import { toLocalDateKey } from '@/presentation/utils/dateKey';
import type { MasteryStatus } from '@/domain/entities/progress';
import { useQuery } from '@tanstack/react-query';
import { getComponentPosition } from '@/presentation/components/ComponentPickerPanel';
import { KanjiPracticePanel } from '@/presentation/components/KanjiPracticePanel';
import { KanjiStrokePlayer } from '@/presentation/components/KanjiStrokePlayer';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import {
  useKanjiListQuery,
  useProgressMapQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import {
  useRecordQuizCompletion,
  useSetStatus,
  useToggleStudyList,
} from '@/presentation/hooks/useStudyMutations';
import { formatReviewDateLabel } from '@/presentation/utils/studyFormatters';

const STATUS_ACTIONS: {
  status: MasteryStatus;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}[] = [
  { status: 'new', label: 'New', Icon: CircleDashed },
  { status: 'learning', label: 'Learning', Icon: BookOpen },
  { status: 'mastered', label: 'Mastered', Icon: CheckCircle2 },
];

export function KanjiDetailPage() {
  const { character: rawCharacter } = useParams<{ character: string }>();
  const character = rawCharacter ? decodeURIComponent(rawCharacter) : '';
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<'study' | 'practice'>('study');

  const { kanjiService } = useAppServices();
  const { kanjiList } = useKanjiListQuery();
  const { getProgressRecord } = useProgressMapQuery();
  const { mutateAsync: setStatus } = useSetStatus();
  const { mutateAsync: toggleStudyList } = useToggleStudyList();
  const { mutateAsync: recordQuizCompletion } = useRecordQuizCompletion();

  const index = kanjiList.findIndex((item) => item.character === character);
  const kanji = index >= 0 ? kanjiList[index] : null;

  const componentsQuery = useQuery({
    queryKey: [...queryKeys.kanjiLibrary, 'detail-components', character],
    queryFn: () => kanjiService.getComponentsForKanji(character),
    enabled: Boolean(kanji),
  });
  const kanjiComponents = componentsQuery.data ?? [];

  if (!kanji) {
    return (
      <div className="border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl bg-white dark:bg-[#1D1B18] p-8 space-y-4">
        <h1 className="font-display text-2xl font-bold">Kanji not found</h1>
        <Link
          to="/library"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#2B4C7E] dark:text-[#6D94CE] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Library</span>
        </Link>
      </div>
    );
  }

  const prevKanji =
    kanjiList[(index - 1 + kanjiList.length) % kanjiList.length];
  const nextKanji = kanjiList[(index + 1) % kanjiList.length];
  const record = getProgressRecord(kanji.character);

  const nextReviewLabel = !record.inStudyList
    ? 'Not queued'
    : record.nextReviewAt
      ? formatReviewDateLabel(toLocalDateKey(record.nextReviewAt)) ??
        'Not scheduled'
      : 'Today';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/library"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5E5A52] dark:text-[#A39E93] hover:text-[#1C1B19] dark:hover:text-[#F3EFE6]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Library</span>
        </Link>

        <div className="flex items-center gap-2">
          <StatusIndicator status={record.status} />
          <div className="flex items-center gap-1 ml-2">
            <button
              type="button"
              onClick={() => navigate(`/kanji/${encodeURIComponent(prevKanji.character)}`)}
              aria-label={`Previous kanji ${prevKanji.character}`}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] hover:bg-[#F3EFE6] dark:hover:bg-[#22201D] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate(`/kanji/${encodeURIComponent(nextKanji.character)}`)}
              aria-label={`Next kanji ${nextKanji.character}`}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] hover:bg-[#F3EFE6] dark:hover:bg-[#22201D] transition-colors"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Kanji detail view mode"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFECE4] dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'study'}
            onClick={() => setViewMode('study')}
            className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'study'
                ? 'bg-white dark:bg-[#2C2A25] text-[#1C1B19] dark:text-[#F3EFE6] shadow-xs'
                : 'text-[#5E5A52] dark:text-[#A39E93]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Study Info</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'practice'}
            onClick={() => setViewMode('practice')}
            className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'practice'
                ? 'bg-white dark:bg-[#2C2A25] text-[#C83E3B] dark:text-[#F06B68] shadow-xs'
                : 'text-[#5E5A52] dark:text-[#A39E93]'
            }`}
          >
            <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Practice (Stroke · Reading · Meaning)</span>
          </button>
        </div>
      </div>

      {viewMode === 'practice' ? (
        <KanjiPracticePanel
          key={`practice-${kanji.character}`}
          kanji={kanji}
          currentStatus={record.status}
          onSetStatus={async (status) => {
            await setStatus({ character: kanji.character, status });
          }}
          onRecordPractice={async (answeredCount) => {
            await recordQuizCompletion({ answeredCount });
          }}
          onNextKanji={() => navigate(`/kanji/${encodeURIComponent(nextKanji.character)}`)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 sm:p-8">
          <div className="lg:col-span-5 flex flex-col items-center gap-4">
            <KanjiStrokePlayer
              key={kanji.character}
              character={kanji.character}
              autoPlay={true}
            />

            <button
              type="button"
              onClick={() => {
                void toggleStudyList(kanji.character);
              }}
              aria-pressed={record.inStudyList}
              className={`w-full max-w-[300px] inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                record.inStudyList
                  ? 'border-[#2B4C7E] bg-[#2B4C7E]/10 text-[#2B4C7E] dark:text-[#6D94CE]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] text-[#1C1B19] dark:text-[#F3EFE6] hover:bg-[#EFECE4] dark:hover:bg-[#22201D]'
              }`}
            >
              {record.inStudyList ? (
                <>
                  <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                  <span>In Study List</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                  <span>Add to Study List</span>
                </>
              )}
            </button>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <p className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                  {kanji.level ? (
                    <>
                      {kanji.level} <span aria-hidden="true">·</span>{' '}
                    </>
                  ) : null}
                  Grade {kanji.grade} <span aria-hidden="true">·</span>{' '}
                  <span className="font-mono tabular-nums">
                    {kanji.strokes}
                  </span>{' '}
                  strokes <span aria-hidden="true">·</span>{' '}
                  <Link
                    to={`/library?radical=${encodeURIComponent(kanji.radical)}`}
                    className="underline decoration-[#D8D2C5] dark:decoration-[#3A3731] underline-offset-2 hover:text-[#23406B] dark:hover:text-[#6D94CE]"
                  >
                    Radical {kanji.radical}
                  </Link>
                  {kanji.frequency ? (
                    <>
                      {' '}
                      <span aria-hidden="true">·</span>{' '}
                      <span className="font-mono tabular-nums">
                        #{kanji.frequency}
                      </span>
                    </>
                  ) : null}
                </p>
                <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold tracking-tight">
                  {kanji.character} — {kanji.meanings.join(', ')}
                </h1>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-y border-[#E5E1D8] dark:border-[#2C2A25] py-4">
                <div>
                  <div className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                    On&apos;yomi (Sino-Japanese)
                  </div>
                  <div className="mt-1 font-display text-lg font-semibold">
                    {kanji.onyomi.join('、') || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                    Kun&apos;yomi (Native Japanese)
                  </div>
                  <div className="mt-1 font-display text-lg font-semibold">
                    {kanji.kunyomi.join('、') || '—'}
                  </div>
                </div>
                {kanji.nanori.length > 0 && (
                  <div className="sm:col-span-2 pt-2 border-t border-[#E5E1D8]/70 dark:border-[#2C2A25]">
                    <div className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                      Nanori (Name Readings)
                    </div>
                    <div className="mt-1 font-display text-base font-medium">
                      {kanji.nanori.join('、')}
                    </div>
                  </div>
                )}
              </div>

              {kanjiComponents.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                    Components
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {kanjiComponents.map((comp) => {
                      const position = getComponentPosition(comp);
                      return (
                        <Link
                          key={comp.component}
                          to={`/library?component=${encodeURIComponent(comp.component)}`}
                          title={
                            comp.meanings.length > 0
                              ? `${comp.display} — ${comp.meanings.join(', ')}`
                              : comp.display
                          }
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg border border-[#DDD6C6] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] text-sm hover:border-[#23406B] transition-colors"
                        >
                          <span className="font-display font-bold leading-none">
                            {comp.display}
                          </span>
                          {position && (
                            <span className="font-mono text-[10px] text-[#5E5A52] dark:text-[#A39E93]">
                              {position}
                            </span>
                          )}
                          {comp.meanings[0] && (
                            <span className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                              {comp.meanings[0]}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <h2 className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93] mb-2">
                  Vocabulary Words
                </h2>
                {kanji.words.length > 0 ? (
                  <div className="divide-y divide-[#E5E1D8] dark:divide-[#2C2A25] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-xl overflow-hidden">
                    {kanji.words.map((entry) => (
                      <div
                        key={entry.word}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 px-4 py-3 bg-white dark:bg-[#1D1B18]"
                      >
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
                          <span className="font-display text-lg font-bold shrink-0">
                            {entry.word}
                          </span>
                          <span className="text-xs text-[#5E5A52] dark:text-[#A39E93]">
                            {entry.reading}
                          </span>
                          {entry.romaji && (
                            <span className="font-mono text-[11px] text-[#7A746A] dark:text-[#8E887D]">
                              {entry.romaji}
                            </span>
                          )}
                        </div>
                        <span className="text-sm sm:text-right">
                          {entry.meanings.join(', ')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] px-4 py-3 text-xs text-[#5E5A52] dark:text-[#A39E93]">
                    No linked vocabulary words for this kanji.
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5E1D8] dark:border-[#2C2A25] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5A52] dark:text-[#A39E93]">
                <span className="font-medium">Update Mastery Status</span>
                <span className="font-mono tabular-nums">
                  {record.correctCount} / {record.attemptCount} correct{' '}
                  <span aria-hidden="true">·</span> Next review:{' '}
                  {nextReviewLabel}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {STATUS_ACTIONS.map(({ status, label, Icon }) => {
                  const active = record.status === status;
                  const activeStyle =
                    status === 'mastered'
                      ? 'border-[#2E7D5B] bg-[#2E7D5B]/10 text-[#2E7D5B] dark:text-[#57B389]'
                      : status === 'learning'
                        ? 'border-[#2B4C7E] bg-[#2B4C7E]/10 text-[#2B4C7E] dark:text-[#6D94CE]'
                        : 'border-[#1C1B19] bg-[#1C1B19] text-white dark:border-[#F3EFE6] dark:bg-[#F3EFE6] dark:text-[#1C1B19]';

                  return (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        void setStatus({ character: kanji.character, status });
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? activeStyle
                          : 'border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#141311] text-[#5E5A52] dark:text-[#A39E93] hover:text-[#1C1B19] dark:hover:text-[#F3EFE6]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
