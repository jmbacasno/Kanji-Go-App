import { useState, type ComponentType } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  CircleDashed,
  FileText,
  PenLine,
} from 'lucide-react';
import { toLocalDateKey } from '@/shared/utils/date';
import type { MasteryStatus } from '@/domain/entities/progress';
import { useQuery } from '@tanstack/react-query';
import { KanjiPracticePanel } from '@/presentation/features/kanji-detail/components/KanjiPracticePanel';
import { PosCategoryBadge } from '@/presentation/features/kanji-detail/components/PosCategoryBadge';
import { getComponentPosition } from '@/presentation/utils/componentFormatters';
import { getPartOfSpeechGroups } from '@/presentation/utils/posFormatters';
import {
  getKanjiBackDestination,
  getKanjiBackLabel,
} from '@/presentation/components/KanjiLink';
import { KanjiStrokePlayer } from '@/presentation/components/stroke/KanjiStrokePlayer';
import { StatusIndicator } from '@/presentation/components/StatusIndicator';
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
} from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import {
  useKanjiListQuery,
  useProgressMapQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import {
  useMarkPracticed,
  useSetStatus,
  useToggleStudyList,
} from '@/presentation/hooks/useStudyMutations';
import { formatReviewDateLabel } from '@/presentation/utils/studyFormatters';
import { QUIZ_TYPE_LABELS } from '@/presentation/utils/quizUi';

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
  const location = useLocation();
  const navigate = useNavigate();

  const backDestination = getKanjiBackDestination(location.state);
  const backLabel = getKanjiBackLabel(location.state);

  const handleBack = () => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIdx > 0) {
      navigate(-1);
      return;
    }
    navigate(backDestination, { replace: true });
  };

  const [isPracticing, setIsPracticing] = useState(false);

  const { kanjiService, quizService } = useAppServices();
  const { kanjiList } = useKanjiListQuery();
  const { getProgressRecord } = useProgressMapQuery();
  const { mutateAsync: setStatus } = useSetStatus();
  const { mutateAsync: toggleStudyList } = useToggleStudyList();
  const { mutateAsync: markPracticed } = useMarkPracticed();

  const index = kanjiList.findIndex((item) => item.character === character);
  const kanji = index >= 0 ? kanjiList[index] : null;

  const componentsQuery = useQuery({
    queryKey: [...queryKeys.kanjiLibrary, 'detail-components', character],
    queryFn: () => kanjiService.getComponentsForKanji(character),
    enabled: Boolean(kanji),
  });
  const kanjiComponents = componentsQuery.data ?? [];

  const quizHistoryQuery = useQuery({
    queryKey: [...queryKeys.quizHistory, 'character', character],
    queryFn: () => quizService.getCharacterHistorySummary(character),
    enabled: Boolean(kanji),
  });
  const quizHistory = quizHistoryQuery.data;

  if (!kanji) {
    return (
      <Card className="py-8">
        <CardContent className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-card-foreground">
            Kanji not found
          </h1>
          <Button
            variant="ghost"
            onPress={handleBack}
            className="h-auto px-0 text-sm font-medium text-info hover:bg-transparent hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{backLabel}</span>
          </Button>
        </CardContent>
      </Card>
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

  if (isPracticing) {
    return (
      <KanjiPracticePanel
        key={`practice-${kanji.character}`}
        kanji={kanji}
        currentStatus={record.status}
        onSetStatus={async (status) => {
          await setStatus({ character: kanji.character, status });
        }}
        onRecordPractice={async () => {
          await markPracticed(kanji.character);
        }}
        onExit={() => setIsPracticing(false)}
        onNextKanji={() => {
          setIsPracticing(false);
          navigate(`/kanji/${encodeURIComponent(nextKanji.character)}`, {
            replace: true,
            state: location.state,
          });
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button
          variant="ghost"
          onPress={handleBack}
          className="h-auto px-0 text-sm font-medium text-muted-foreground hover:bg-transparent hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </Button>

        <div className="flex items-center gap-2">
          <StatusIndicator status={record.status} />
          <div className="flex items-center gap-1 ml-2">
            <Button
              variant="outline"
              size="icon"
              onPress={() =>
                navigate(`/kanji/${encodeURIComponent(prevKanji.character)}`, {
                  replace: true,
                  state: location.state,
                })
              }
              aria-label={`Previous kanji ${prevKanji.character}`}
              className="w-10 h-10"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onPress={() =>
                navigate(`/kanji/${encodeURIComponent(nextKanji.character)}`, {
                  replace: true,
                  state: location.state,
                })
              }
              aria-label={`Next kanji ${nextKanji.character}`}
              className="w-10 h-10"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>

      <Card className="py-6 sm:py-8">
        <CardContent className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 flex flex-col items-center gap-4">
            <KanjiStrokePlayer
              key={kanji.character}
              character={kanji.character}
              autoPlay={false}
            />

            <div className="w-full max-w-[300px] space-y-3">
              <div className="space-y-2">
                <Button
                  variant="outline"
                  onPress={() => {
                    void toggleStudyList(kanji.character);
                  }}
                  aria-pressed={record.inStudyList}
                  className={`w-full h-11 px-4 text-xs font-medium whitespace-nowrap shrink-0 ${
                    record.inStudyList
                      ? 'border-info bg-info/10 text-info hover:bg-info/15 hover:text-info '
                      : 'bg-muted/40'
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
                </Button>

                <Button
                  onPress={() => setIsPracticing(true)}
                  className="w-full h-11 px-4 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <PenLine className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {record.lastPracticedAt ? 'Practice Again' : 'Practice Now'}
                  </span>
                </Button>

                <Link
                  to={`/kanji/${encodeURIComponent(kanji.character)}/practice-sheet`}
                  state={location.state}
                  className={cn(
                    buttonVariants({ variant: 'outline' }),
                    'w-full h-11 px-4 text-xs font-medium whitespace-nowrap shrink-0'
                  )}
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Practice Sheet PDF</span>
                </Link>
              </div>

                <div className="pt-2 space-y-2 border-t border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="font-medium">Mastery</span>
                    <span className="font-mono tabular-nums">
                      Next review: {nextReviewLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {STATUS_ACTIONS.map(({ status, label, Icon }) => {
                      const active = record.status === status;
                      const activeStyle =
                        status === 'mastered'
                          ? 'border-success bg-success/10 text-success hover:bg-success/15 hover:text-success '
                          : status === 'learning'
                            ? 'border-info bg-info/10 text-info hover:bg-info/15 hover:text-info '
                            : 'border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground';

                      return (
                        <Button
                          key={status}
                          variant="outline"
                          aria-pressed={active}
                          onPress={() => {
                            void setStatus({ character: kanji.character, status });
                          }}
                          className={`h-10 px-2 text-xs font-medium whitespace-nowrap shrink-0 ${
                            active
                              ? activeStyle
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{label}</span>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-card-foreground">
                  {kanji.character} — {kanji.meanings.join(', ')}
                </h1>

                <div className="divide-y divide-border/70 border-y border-border">
                  <div className="py-3">
                    <div className="text-xs font-medium text-muted-foreground">
                      On&apos;yomi (Sino-Japanese)
                    </div>
                    <div className="mt-1 font-display text-lg font-semibold text-card-foreground">
                      {kanji.onyomi.join('、') || '—'}
                    </div>
                  </div>
                  <div className="py-3">
                    <div className="text-xs font-medium text-muted-foreground">
                      Kun&apos;yomi (Native Japanese)
                    </div>
                    <div className="mt-1 font-display text-lg font-semibold text-card-foreground">
                      {kanji.kunyomi.join('、') || '—'}
                    </div>
                  </div>
                  {kanji.nanori.length > 0 && (
                    <div className="py-3">
                      <div className="text-xs font-medium text-muted-foreground">
                        Nanori (Name Readings)
                      </div>
                      <div className="mt-1 font-display text-base font-medium text-card-foreground">
                        {kanji.nanori.join('、')}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {kanji.jlptLevel && (
                    <Badge variant="secondary">{kanji.jlptLevel}</Badge>
                  )}
                  <Badge variant="outline">Grade {kanji.grade}</Badge>
                  <Badge variant="outline" className="font-mono tabular-nums">
                    {kanji.strokeCount} strokes
                  </Badge>
                  <Badge variant="outline">Radical {kanji.radical}</Badge>
                  {kanji.frequency ? (
                    <Badge variant="outline" className="font-mono tabular-nums">
                      #{kanji.frequency}
                    </Badge>
                  ) : null}
                </div>

                {kanjiComponents.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-muted-foreground">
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
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg border border-border bg-muted/40 text-sm hover:border-info transition-colors"
                          >
                            <span className="font-display font-bold leading-none">
                              {comp.display}
                            </span>
                            {position && (
                              <span className="font-mono text-[10px] text-muted-foreground">
                                {position}
                              </span>
                            )}
                            {comp.meanings[0] && (
                              <span className="text-xs text-muted-foreground">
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
                  <h2 className="text-xs font-medium text-muted-foreground mb-2">
                    Vocabulary Words
                  </h2>
                  {kanji.words.length > 0 ? (
                    <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
                      {kanji.words.map((entry) => {
                        const posGroups = getPartOfSpeechGroups(entry.partOfSpeech);
                        return (
                          <div
                            key={entry.word}
                            className="flex flex-col gap-1 px-4 py-3 bg-card"
                          >
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                              <span className="font-display text-lg font-bold leading-snug shrink-0">
                                {entry.word}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {entry.reading}
                              </span>
                              {entry.jlptLevel && (
                                <Badge variant="secondary">
                                  {entry.jlptLevel}
                                </Badge>
                              )}
                              {posGroups.map((group) => (
                                <PosCategoryBadge
                                  key={group.category}
                                  group={group}
                                />
                              ))}
                            </div>
                            <span className="text-sm text-card-foreground">
                              {entry.meanings.join(', ')}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
                      No linked vocabulary words for this kanji.
                    </div>
                  )}
                </div>
              </div>

              {quizHistory && quizHistory.totalAnswered > 0 && (
                <div className="pt-4 border-t border-border space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-muted-foreground">
                      Quiz History
                    </span>
                    <span className="font-mono tabular-nums text-muted-foreground">
                      <span
                        className={`font-semibold ${
                          quizHistory.accuracyPct >= 80
                            ? 'text-success'
                            : quizHistory.accuracyPct >= 50
                              ? 'text-info'
                              : 'text-danger'
                        }`}
                      >
                        {quizHistory.accuracyPct}%
                      </span>{' '}
                      ({quizHistory.totalCorrect}/{quizHistory.totalAnswered})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    {quizHistory.byType.map((item) => (
                      <span key={item.type} className="font-mono tabular-nums">
                        <span className="font-body">
                          {QUIZ_TYPE_LABELS[item.type]}:
                        </span>{' '}
                        {item.correct}/{item.total}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
