import type {
  GoalType,
  JlptLevel,
  KanjiEntry,
} from '@/domain/entities/kanji';
import type { BoardSummary, MasteryStatus } from '@/domain/entities/progress';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import {
  computeFinishEstimate,
  computeGoalProgress,
  computeStreakStats,
  deriveDailyActivity,
  isStreakDayActive,
  selectTodaysKanji,
  shouldShowBackupReminder,
  type DailyActivitySummary,
  type FinishEstimateResult,
  type GoalProgressStats,
  type StreakStats,
} from '@/domain/services/homeStats';
import {
  computeBoardSummary,
  getKanjiRecord,
} from '@/domain/services/kanjiEngine';
import { addDaysToDateKey, toLocalDateKey } from '@/shared/utils/date';

const HEATMAP_DAYS = 35;
const JLPT_LEVELS: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export interface HomeOverviewResult {
  summary: BoardSummary;
  goalStats: GoalProgressStats;
  streakStats: StreakStats;
  todaysKanji: KanjiEntry | null;
  todaysKanjiStatus: MasteryStatus | null;
  showBackupReminder: boolean;
}

export type HeatmapDayStats = DailyActivitySummary;

export interface LevelBreakdownItem {
  level: JlptLevel;
  total: number;
  mastered: number;
  learning: number;
  statusNew: number;
  pct: number;
}

export interface StudyStatsResult {
  heatmapDays: HeatmapDayStats[];
  totalReviews: number;
  activeDaysTotal: number;
  levelBreakdown: LevelBreakdownItem[];
  estimate: FinishEstimateResult;
  goalType: GoalType;
  dailyTarget: number;
}

export class StudyDashboardService {
  constructor(private readonly uow: UnitOfWork) {}

  async getHomeOverview(now: Date = new Date()): Promise<HomeOverviewResult> {
    const [kanjiList, progress, reviewLogs, quizHistory, user] =
      await Promise.all([
        this.uow.kanji.getAll(),
        this.uow.progress.getAll(),
        this.uow.reviewLogs.getAll(),
        this.uow.quizHistory.getAll(),
        this.uow.user.get(),
      ]);

    const todayKey = toLocalDateKey(now);
    const dailyActivity = deriveDailyActivity(reviewLogs, quizHistory);
    const summary = computeBoardSummary(kanjiList, progress, now);
    const goalStats = computeGoalProgress(user.goalType, kanjiList, progress);
    const streakStats = computeStreakStats(dailyActivity, todayKey);
    const todaysKanji = selectTodaysKanji({
      allKanji: kanjiList,
      goalType: user.goalType,
      progress,
    });
    const todaysKanjiStatus = todaysKanji
      ? getKanjiRecord(progress, todaysKanji.character).masteryStatus
      : null;
    const showBackupReminder = shouldShowBackupReminder({
      lastBackupExportAt: user.lastBackupExportAt,
      dailyActivity,
      now,
    });

    return {
      summary,
      goalStats,
      streakStats,
      todaysKanji,
      todaysKanjiStatus,
      showBackupReminder,
    };
  }

  async getStudyStats(
    now: Date,
    remainingInGoal: number
  ): Promise<StudyStatsResult> {
    const [kanjiList, progress, reviewLogs, quizHistory, user] =
      await Promise.all([
        this.uow.kanji.getAll(),
        this.uow.progress.getAll(),
        this.uow.reviewLogs.getAll(),
        this.uow.quizHistory.getAll(),
        this.uow.user.get(),
      ]);

    const todayKey = toLocalDateKey(now);
    const dailyActivity = deriveDailyActivity(reviewLogs, quizHistory);
    const heatmapDays: HeatmapDayStats[] = [];
    for (let offset = HEATMAP_DAYS - 1; offset >= 0; offset -= 1) {
      const key = addDaysToDateKey(todayKey, -offset);
      const day = dailyActivity[key];
      const reviewCount = day?.reviewCount ?? 0;
      const quizCount = day?.quizCount ?? 0;
      heatmapDays.push({
        dateKey: key,
        reviewCount,
        quizCount,
        totalActivity: reviewCount + quizCount,
      });
    }

    const totalReviews = reviewLogs.length;
    const activeDaysTotal =
      Object.values(dailyActivity).filter(isStreakDayActive).length;

    const levelBreakdown: LevelBreakdownItem[] = JLPT_LEVELS.map((level) => {
      const subset = kanjiList.filter((k) => k.jlptLevel === level);
      let mastered = 0;
      let learning = 0;
      let statusNew = 0;
      for (const k of subset) {
        const st = getKanjiRecord(progress, k.character).masteryStatus;
        if (st === 'mastered') mastered += 1;
        else if (st === 'learning') learning += 1;
        else statusNew += 1;
      }
      const pct =
        subset.length > 0 ? Math.round((mastered / subset.length) * 100) : 0;
      return {
        level,
        total: subset.length,
        mastered,
        learning,
        statusNew,
        pct,
      };
    }).filter((item) => item.total > 0);

    const estimate = computeFinishEstimate({
      remainingKanji: remainingInGoal,
      dailyActivity,
      dailyTarget: user.dailyReviewTarget,
      now,
    });

    return {
      heatmapDays,
      totalReviews,
      activeDaysTotal,
      levelBreakdown,
      estimate,
      goalType: user.goalType,
      dailyTarget: user.dailyReviewTarget,
    };
  }
}
