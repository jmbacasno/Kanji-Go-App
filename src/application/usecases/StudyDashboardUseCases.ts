import type {
  GoalType,
  JlptLevel,
  KanjiEntry,
} from '@/domain/entities/kanji';
import type { BoardSummary, MasteryStatus } from '@/domain/entities/progress';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import {
  computeFinishEstimate,
  computeGoalProgress,
  computeStreakStats,
  isStreakDayActive,
  selectTodaysKanji,
  shouldShowBackupReminder,
  type FinishEstimateResult,
  type GoalProgressStats,
  type StreakStats,
} from '@/domain/services/homeStats';
import {
  computeBoardSummary,
  getKanjiRecord,
  getLocalDateKey,
} from '@/domain/services/kanjiEngine';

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

export interface HeatmapDayStats {
  dateKey: string;
  reviewedCount: number;
  learnedCount: number;
  totalActivity: number;
}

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
}

export class StudyDashboardUseCases {
  constructor(
    private readonly kanjiRepo: KanjiRepository,
    private readonly progressRepo: ProgressRepository,
    private readonly activityRepo: ActivityRepository,
    private readonly settingsRepo: SettingsRepository
  ) {}

  async getHomeOverview(now: Date = new Date()): Promise<HomeOverviewResult> {
    const [kanjiList, progress, activityLogs, settings] = await Promise.all([
      this.kanjiRepo.getAll(),
      this.progressRepo.getAll(),
      this.activityRepo.getAll(),
      this.settingsRepo.get(),
    ]);

    const todayKey = getLocalDateKey(now);
    const summary = computeBoardSummary(kanjiList, progress, now);
    const goalStats = computeGoalProgress(settings.goalType, kanjiList, progress);
    const streakStats = computeStreakStats(activityLogs, todayKey);
    const todaysKanji = selectTodaysKanji({
      allKanji: kanjiList,
      goalType: settings.goalType,
      progress,
      dateKey: todayKey,
      existingPick: settings.dailyKanjiPick,
    });
    const todaysKanjiStatus = todaysKanji
      ? getKanjiRecord(progress, todaysKanji.id).status
      : null;
    const showBackupReminder = shouldShowBackupReminder({
      lastBackupExportAt: settings.lastBackupExportAt,
      activityLogs,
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
    const [kanjiList, progress, activityLogs, settings] = await Promise.all([
      this.kanjiRepo.getAll(),
      this.progressRepo.getAll(),
      this.activityRepo.getAll(),
      this.settingsRepo.get(),
    ]);

    const heatmapDays: HeatmapDayStats[] = [];
    for (let offset = HEATMAP_DAYS - 1; offset >= 0; offset -= 1) {
      const dt = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - offset
      );
      const key = getLocalDateKey(dt);
      const log = activityLogs[key];
      const reviewedCount = log?.reviewedCount ?? 0;
      const learnedCount = log?.learnedCount ?? 0;
      heatmapDays.push({
        dateKey: key,
        reviewedCount,
        learnedCount,
        totalActivity: reviewedCount + learnedCount,
      });
    }

    const totalReviews = Object.values(activityLogs).reduce(
      (sum, log) => sum + log.reviewedCount,
      0
    );
    const activeDaysTotal =
      Object.values(activityLogs).filter(isStreakDayActive).length;

    const levelBreakdown: LevelBreakdownItem[] = JLPT_LEVELS.map((level) => {
      const subset = kanjiList.filter((k) => k.jlptLevel === level);
      let mastered = 0;
      let learning = 0;
      let statusNew = 0;
      for (const k of subset) {
        const st = getKanjiRecord(progress, k.id).status;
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
      activityLogs,
      dailyTarget: settings.dailyTarget,
      now,
    });

    return {
      heatmapDays,
      totalReviews,
      activeDaysTotal,
      levelBreakdown,
      estimate,
      goalType: settings.goalType,
    };
  }
}
