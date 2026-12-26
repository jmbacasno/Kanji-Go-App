import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, BarChart3, Clock, History } from 'lucide-react';
import type { QuizSource } from '@/domain/entities/quiz';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppBootstrap } from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { QUIZ_TYPE_LABELS } from '@/presentation/utils/quizUi';

const SOURCE_LABELS: Record<QuizSource, string> = {
  deck: 'Deck Quiz',
  practice: 'Kanji Practice',
  retry: 'Retry Quiz',
};

const INITIAL_SESSION_LIMIT = 8;

function formatQuizTimestamp(timestampMs: number): string {
  return new Date(timestampMs).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getAccuracyColorClass(pct: number): string {
  if (pct >= 80) return 'text-[#2E7D5B] dark:text-[#57B389]';
  if (pct >= 50) return 'text-[#2B4C7E] dark:text-[#6D94CE]';
  return 'text-[#C83E3B] dark:text-[#F06B68]';
}

function getAccuracyBarClass(pct: number): string {
  if (pct >= 80) return 'bg-[#2E7D5B] dark:bg-[#57B389]';
  if (pct >= 50) return 'bg-[#2B4C7E] dark:bg-[#6D94CE]';
  return 'bg-[#C83E3B] dark:bg-[#F06B68]';
}

export function QuizHistorySection() {
  const { quizService } = useAppServices();
  const { hydrated } = useAppBootstrap();
  const [showAllSessions, setShowAllSessions] = useState(false);

  const historyQuery = useQuery({
    queryKey: [...queryKeys.quizHistory, 'summary'],
    queryFn: () => quizService.getHistorySummary(),
    enabled: hydrated,
  });

  if (!hydrated || historyQuery.isPending) {
    return (
      <Card aria-label="Quiz History">
        <CardContent className="text-xs text-muted-foreground">
          Loading quiz history...
        </CardContent>
      </Card>
    );
  }

  const summary = historyQuery.data;
  if (!summary || summary.totalAnswered === 0) {
    return (
      <Card aria-label="Quiz History">
        <CardHeader className="gap-2">
          <div className="flex items-center gap-2">
            <History className="size-4 text-muted-foreground" aria-hidden="true" />
            <CardTitle className="font-display text-lg font-bold">
              Quiz History
            </CardTitle>
          </div>
          <p className="text-xs text-muted-foreground">
            No completed quizzes yet. Finish a deck quiz or kanji practice round to track accuracy, weak kanji, and past sessions here.
          </p>
        </CardHeader>
      </Card>
    );
  }

  const visibleSessions = showAllSessions
    ? summary.sessions
    : summary.sessions.slice(0, INITIAL_SESSION_LIMIT);
  const hasMoreSessions = summary.sessions.length > INITIAL_SESSION_LIMIT;

  return (
    <Card aria-label="Quiz History">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History
            className="size-4 text-[#2B4C7E] dark:text-[#6D94CE]"
            aria-hidden="true"
          />
          <CardTitle className="font-display text-lg font-bold">
            Quiz History
          </CardTitle>
        </div>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {summary.sessionCount} {summary.sessionCount === 1 ? 'session' : 'sessions'}
        </span>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid grid-cols-3 gap-3 py-3 border-y border-border text-center">
          <div className="space-y-0.5">
            <div className="font-mono text-2xl font-bold tabular-nums">
              {summary.totalAnswered}
            </div>
            <div className="text-[11px] text-muted-foreground">Answered</div>
          </div>
          <div className="space-y-0.5">
            <div
              className={`font-mono text-2xl font-bold tabular-nums ${getAccuracyColorClass(summary.accuracyPct)}`}
            >
              {summary.accuracyPct}%
            </div>
            <div className="text-[11px] text-muted-foreground">Accuracy</div>
          </div>
          <div className="space-y-0.5">
            <div className="font-mono text-2xl font-bold tabular-nums">
              {summary.totalCorrect}
            </div>
            <div className="text-[11px] text-muted-foreground">Correct</div>
          </div>
        </div>

        {summary.byType.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <BarChart3 className="size-3.5" aria-hidden="true" />
              <span>Accuracy by Question Type</span>
            </div>
            <div className="space-y-2.5">
              {summary.byType.map((item) => (
                <div key={item.type} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium truncate">
                      {QUIZ_TYPE_LABELS[item.type]}
                    </span>
                    <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                      {item.correct}/{item.total}{' '}
                      <span
                        className={`font-semibold ${getAccuracyColorClass(item.accuracyPct)}`}
                      >
                        ({item.accuracyPct}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${getAccuracyBarClass(item.accuracyPct)}`}
                      style={{ width: `${item.accuracyPct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {summary.weakestKanji.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-border">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <AlertCircle
                className="size-3.5 text-[#C83E3B] dark:text-[#F06B68]"
                aria-hidden="true"
              />
              <span>Most Missed Kanji</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {summary.weakestKanji.map((item) => (
                <Link
                  key={item.character}
                  to={`/kanji/${encodeURIComponent(item.character)}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border bg-muted/40 hover:border-ring transition-colors"
                >
                  <span className="font-display text-2xl font-bold leading-none">
                    {item.character}
                  </span>
                  <div className="text-right leading-tight">
                    <div
                      className={`font-mono text-xs font-semibold tabular-nums ${getAccuracyColorClass(item.accuracyPct)}`}
                    >
                      {item.accuracyPct}%
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-muted-foreground">
                      {item.misses} miss{item.misses === 1 ? '' : 'es'}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3 pt-4 border-t border-border">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Clock className="size-3.5" aria-hidden="true" />
            <span>Recent Sessions</span>
          </div>
          <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
            {visibleSessions.map((session) => (
              <div
                key={session.sessionId}
                className="px-4 py-3 bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-semibold">
                      {SOURCE_LABELS[session.quizSource]}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatQuizTimestamp(session.completedAt)}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-1.5">
                    {session.quizSource === 'practice' &&
                    session.characters[0] ? (
                      <Link
                        to={`/kanji/${encodeURIComponent(session.characters[0])}`}
                        className="font-display font-bold text-sm text-foreground hover:text-[#2B4C7E] dark:hover:text-[#6D94CE]"
                      >
                        {session.characters[0]}
                      </Link>
                    ) : session.missedCharacters.length > 0 ? (
                      <>
                        <span>Missed:</span>
                        {session.missedCharacters.slice(0, 6).map((ch) => (
                          <Link
                            key={ch}
                            to={`/kanji/${encodeURIComponent(ch)}`}
                            className="font-display font-semibold text-[#C83E3B] dark:text-[#F06B68] hover:underline"
                          >
                            {ch}
                          </Link>
                        ))}
                        {session.missedCharacters.length > 6 && (
                          <span>+{session.missedCharacters.length - 6}</span>
                        )}
                      </>
                    ) : (
                      <span>No missed kanji</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                  <span className="text-xs text-muted-foreground">
                    {session.correctCount}/{session.totalCount}
                  </span>
                  <span
                    className={`text-sm font-bold min-w-[3.25rem] text-right ${getAccuracyColorClass(session.accuracyPct)}`}
                  >
                    {session.accuracyPct}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          {hasMoreSessions && (
            <Button
              type="button"
              variant="link"
              size="sm"
              onPress={() => setShowAllSessions((v) => !v)}
              className="h-auto p-0 text-xs text-[#2B4C7E] dark:text-[#6D94CE]"
            >
              {showAllSessions
                ? 'Show fewer sessions'
                : `Show all ${summary.sessions.length} sessions`}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
