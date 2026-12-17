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
import type { MasteryStatus } from '@/domain/entities/progress';
import { getKanjiRecord } from '@/domain/services/kanjiEngine';
import {
  formatReviewDateLabel,
  toLocalDateKey,
} from '@/domain/services/reviewScheduler';
import { KanjiPracticePanel } from '@/presentation/components/KanjiPracticePanel';
import { KanjiStrokePlayer } from '@/presentation/components/KanjiStrokePlayer';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import { useAppServices } from '@/presentation/hooks/useAppServices';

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
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<'study' | 'practice'>('study');

  const {
    kanjiList,
    progress,
    setStatus,
    toggleStudyList,
    recordKanjiPractice,
  } = useAppServices();

  const index = kanjiList.findIndex((item) => item.id === id);
  const kanji = index >= 0 ? kanjiList[index] : null;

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
  const record = getKanjiRecord(progress, kanji.id);

  const nextReviewLabel = record.nextReviewAt
    ? formatReviewDateLabel(toLocalDateKey(record.nextReviewAt)) ?? 'Not scheduled'
    : 'Not scheduled';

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
              onClick={() => navigate(`/kanji/${prevKanji.id}`)}
              aria-label={`Previous kanji ${prevKanji.character}`}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] hover:bg-[#F3EFE6] dark:hover:bg-[#22201D] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate(`/kanji/${nextKanji.id}`)}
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
          key={`practice-${kanji.id}`}
          kanji={kanji}
          currentStatus={record.status}
          onSetStatus={(status) => setStatus(kanji.id, status)}
          onRecordPractice={recordKanjiPractice}
          onNextKanji={() => navigate(`/kanji/${nextKanji.id}`)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white dark:bg-[#1D1B18] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl p-6 sm:p-8">
          <div className="lg:col-span-5 flex flex-col items-center gap-4">
            <KanjiStrokePlayer
              key={kanji.id}
              character={kanji.character}
              autoPlay={true}
            />

            <button
              type="button"
              onClick={() => {
                void toggleStudyList(kanji.id);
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
                  {kanji.jlptLevel} <span aria-hidden="true">·</span> Grade{' '}
                  {kanji.grade} <span aria-hidden="true">·</span>{' '}
                  <span className="font-mono tabular-nums">
                    {kanji.strokeCount}
                  </span>{' '}
                  strokes <span aria-hidden="true">·</span> Radical{' '}
                  {kanji.radical}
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
              </div>

              <div className="rounded-xl border border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] p-4 space-y-1">
                <div className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93]">
                  Memory Mnemonic
                </div>
                <p className="text-sm leading-relaxed">{kanji.mnemonic}</p>
              </div>

              <div>
                <h2 className="text-xs font-medium text-[#5E5A52] dark:text-[#A39E93] mb-2">
                  Vocabulary Examples
                </h2>
                <div className="divide-y divide-[#E5E1D8] dark:divide-[#2C2A25] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-xl overflow-hidden">
                  {kanji.examples.map((ex) => (
                    <div
                      key={ex.word}
                      className="flex items-center justify-between gap-4 px-4 py-3 bg-white dark:bg-[#1D1B18]"
                    >
                      <div className="flex items-baseline gap-3 min-w-0">
                        <span className="font-display text-lg font-bold shrink-0">
                          {ex.word}
                        </span>
                        <span className="text-xs text-[#5E5A52] dark:text-[#A39E93] truncate">
                          {ex.reading}
                        </span>
                      </div>
                      <span className="text-sm text-right shrink-0">
                        {ex.meaning}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5E1D8] dark:border-[#2C2A25] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5A52] dark:text-[#A39E93]">
                <span className="font-medium">
                  Update Mastery Status
                  {record.status === 'new' && (
                    <span className="font-normal">
                      {' '}
                      (due today when marked Learning)
                    </span>
                  )}
                </span>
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
                        void setStatus(kanji.id, status);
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
