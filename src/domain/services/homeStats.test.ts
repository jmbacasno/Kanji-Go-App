import { describe, expect, it } from 'vitest';
import {
  computeFinishEstimate,
  computeGoalProgress,
  computeStreakStats,
  getTimeGreeting,
  selectTodaysKanji,
  shouldShowBackupReminder,
} from '@/domain/services/homeStats';
import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';

function makeKanji(
  id: string,
  character: string,
  overrides: Partial<KanjiEntry> = {}
): KanjiEntry {
  return {
    id,
    character,
    unicode: '04e00',
    meanings: [id],
    onyomi: ['オン'],
    kunyomi: ['くん'],
    strokeCount: 3,
    jlptLevel: 'N5',
    grade: 1,
    frequency: 10,
    learningOrder: 1,
    category: 'Foundations',
    radical: '一',
    mnemonic: 'Test',
    examples: [],
    ...overrides,
  };
}

function makeProgress(
  kanjiId: string,
  overrides: Partial<KanjiProgressRecord> = {}
): KanjiProgressRecord {
  return {
    kanjiId,
    status: 'new',
    correctCount: 0,
    attemptCount: 0,
    intervalDays: 0,
    nextReviewAt: null,
    lastReviewedAt: null,
    inStudyList: false,
    ...overrides,
  };
}

describe('computeStreakStats', () => {
  it('counts days with either >= 1 review or >= 1 new kanji studied', () => {
    const logs: Record<string, ActivityLogRecord> = {
      '2026-12-14': { dateKey: '2026-12-14', reviewedCount: 0, learnedCount: 1 },
      '2026-12-15': { dateKey: '2026-12-15', reviewedCount: 3, learnedCount: 0 },
      '2026-12-16': { dateKey: '2026-12-16', reviewedCount: 1, learnedCount: 0 },
    };

    const stats = computeStreakStats(logs, '2026-12-16');
    expect(stats).toEqual({
      streakDays: 3,
      studiedToday: true,
      activeDaysCount: 3,
    });
  });

  it('preserves yesterday streak before today is studied and resets after a missed day', () => {
    const yesterdayOnly: Record<string, ActivityLogRecord> = {
      '2026-12-14': { dateKey: '2026-12-14', reviewedCount: 2, learnedCount: 0 },
      '2026-12-15': { dateKey: '2026-12-15', reviewedCount: 0, learnedCount: 2 },
    };
    expect(computeStreakStats(yesterdayOnly, '2026-12-16')).toEqual({
      streakDays: 2,
      studiedToday: false,
      activeDaysCount: 2,
    });

    const broken: Record<string, ActivityLogRecord> = {
      '2026-12-13': { dateKey: '2026-12-13', reviewedCount: 5, learnedCount: 0 },
      '2026-12-14': { dateKey: '2026-12-14', reviewedCount: 0, learnedCount: 0 },
    };
    expect(computeStreakStats(broken, '2026-12-16')).toEqual({
      streakDays: 0,
      studiedToday: false,
      activeDaysCount: 1,
    });
  });
});

describe('selectTodaysKanji', () => {
  const deck: KanjiEntry[] = [
    makeKanji('n5-a', '一', { jlptLevel: 'N5', learningOrder: 1 }),
    makeKanji('n5-b', '二', { jlptLevel: 'N5', learningOrder: 2 }),
    makeKanji('n4-a', '心', { jlptLevel: 'N4', grade: 2, learningOrder: 10 }),
  ];

  it('prioritizes Study List in learning order before goal unstudied kanji', () => {
    const progress: Record<string, KanjiProgressRecord> = {
      'n4-a': makeProgress('n4-a', { inStudyList: true }),
    };

    const picked = selectTodaysKanji({
      allKanji: deck,
      goalType: 'jlpt-n5',
      progress,
      dateKey: '2026-12-16',
    });

    expect(picked?.id).toBe('n4-a');
  });

  it('falls back to unstudied kanji in the active goal in learning order', () => {
    const progress: Record<string, KanjiProgressRecord> = {
      'n5-a': makeProgress('n5-a', { status: 'mastered' }),
    };

    const picked = selectTodaysKanji({
      allKanji: deck,
      goalType: 'jlpt-n5',
      progress,
      dateKey: '2026-12-16',
    });

    expect(picked?.id).toBe('n5-b');
  });

  it('keeps the same kanji all day once picked, and picks fresh on a new day', () => {
    const progress: Record<string, KanjiProgressRecord> = {
      'n5-a': makeProgress('n5-a', { status: 'mastered' }),
    };

    const sameDay = selectTodaysKanji({
      allKanji: deck,
      goalType: 'jlpt-n5',
      progress,
      dateKey: '2026-12-16',
      existingPick: { dateKey: '2026-12-16', kanjiId: 'n5-a' },
    });
    expect(sameDay?.id).toBe('n5-a');

    const nextDay = selectTodaysKanji({
      allKanji: deck,
      goalType: 'jlpt-n5',
      progress,
      dateKey: '2026-12-17',
      existingPick: { dateKey: '2026-12-16', kanjiId: 'n5-a' },
    });
    expect(nextDay?.id).toBe('n5-b');
  });
});

describe('computeFinishEstimate', () => {
  it('shows guidance message when fewer than 7 days of activity exist', () => {
    const logs: Record<string, ActivityLogRecord> = {};
    for (let i = 1; i <= 6; i += 1) {
      const key = `2026-12-0${i}`;
      logs[key] = { dateKey: key, reviewedCount: 5, learnedCount: 2 };
    }

    const res = computeFinishEstimate({
      remainingKanji: 40,
      activityLogs: logs,
      dailyTarget: 10,
      now: new Date(2026, 11, 16),
    });

    expect(res.status).toBe('insufficient-data');
    if (res.status === 'insufficient-data') {
      expect(res.message).toBe('Keep studying to see an estimate');
    }
  });

  it('computes estimated finish date once 7+ active days exist', () => {
    const logs: Record<string, ActivityLogRecord> = {};
    for (let i = 1; i <= 7; i += 1) {
      const key = `2026-12-0${i}`;
      logs[key] = { dateKey: key, reviewedCount: 5, learnedCount: 2 };
    }

    const res = computeFinishEstimate({
      remainingKanji: 20,
      activityLogs: logs,
      dailyTarget: 10,
      now: new Date(2026, 11, 16),
    });

    expect(res.status).toBe('estimated');
    if (res.status === 'estimated') {
      expect(res.daysLeft).toBe(10);
      expect(res.finishDateLabel.length).toBeGreaterThan(0);
    }
  });

  it('returns completed when remaining kanji is 0', () => {
    const res = computeFinishEstimate({
      remainingKanji: 0,
      activityLogs: {},
      dailyTarget: 10,
    });
    expect(res.status).toBe('completed');
  });
});

describe('goal progress, backup reminder & greeting', () => {
  it('detects completed goal and suggests the next level', () => {
    const deck = [
      makeKanji('n5-a', '一', { jlptLevel: 'N5' }),
      makeKanji('n4-a', '心', { jlptLevel: 'N4', grade: 2 }),
    ];
    const progress = {
      'n5-a': makeProgress('n5-a', { status: 'mastered' }),
    };

    const goal = computeGoalProgress('jlpt-n5', deck, progress);
    expect(goal.isComplete).toBe(true);
    expect(goal.percentage).toBe(100);
    expect(goal.nextGoalId).toBe('jlpt-n4');
  });

  it('treats JLPT and School grade goals as accumulative on Home', () => {
    const deck = [
      makeKanji('n5-a', '一', { jlptLevel: 'N5', grade: 1, learningOrder: 1 }),
      makeKanji('n4-a', '心', { jlptLevel: 'N4', grade: 2, learningOrder: 2 }),
      makeKanji('n3-a', '葉', { jlptLevel: 'N3', grade: 3, learningOrder: 3 }),
      makeKanji('n2-a', '党', { jlptLevel: 'N2', grade: 6, learningOrder: 4 }),
      makeKanji('n1-a', '哲', { jlptLevel: 'N1', grade: 7, learningOrder: 5 }),
    ];

    const progress = {
      'n5-a': makeProgress('n5-a', { status: 'mastered' }),
    };

    // JLPT N4 includes N5 + N4 (2 total, 1 mastered -> 50%)
    const n4Goal = computeGoalProgress('jlpt-n4', deck, progress);
    expect(n4Goal.total).toBe(2);
    expect(n4Goal.mastered).toBe(1);
    expect(n4Goal.percentage).toBe(50);
    expect(n4Goal.isComplete).toBe(false);

    // Grade 3 includes Grades 1, 2, 3 (3 total, 1 mastered -> 33%)
    const grade3Goal = computeGoalProgress('grade-3', deck, progress);
    expect(grade3Goal.total).toBe(3);
    expect(grade3Goal.mastered).toBe(1);
    expect(grade3Goal.percentage).toBe(33);

    // Secondary includes all school grades 1..Secondary
    const secondaryGoal = computeGoalProgress('secondary', deck, progress);
    expect(secondaryGoal.total).toBe(5);
    expect(secondaryGoal.mastered).toBe(1);

    // Today's kanji for JLPT N3 still starts with unstudied N4 before N3
    const todaysForN3 = selectTodaysKanji({
      allKanji: deck,
      goalType: 'jlpt-n3',
      progress,
      dateKey: '2026-12-16',
    });
    expect(todaysForN3?.id).toBe('n4-a');
  });

  it('shows backup reminder only when last export is over 14 days old', () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    expect(
      shouldShowBackupReminder({
        lastBackupExportAt: '2026-12-05T12:00:00.000Z',
        activityLogs: {},
        now,
      })
    ).toBe(false);

    expect(
      shouldShowBackupReminder({
        lastBackupExportAt: '2026-11-30T12:00:00.000Z',
        activityLogs: {},
        now,
      })
    ).toBe(true);

    expect(
      shouldShowBackupReminder({
        lastBackupExportAt: null,
        activityLogs: {
          '2026-12-15': {
            dateKey: '2026-12-15',
            reviewedCount: 3,
            learnedCount: 1,
          },
        },
        now,
      })
    ).toBe(false);
  });

  it('returns time-appropriate greeting', () => {
    expect(getTimeGreeting(new Date(2026, 11, 16, 8, 0))).toBe('Good morning');
    expect(getTimeGreeting(new Date(2026, 11, 16, 14, 0))).toBe('Good afternoon');
    expect(getTimeGreeting(new Date(2026, 11, 16, 20, 0))).toBe('Good evening');
  });
});
