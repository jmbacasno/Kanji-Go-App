# Kanji Go — Technical Specification

## 1. Routing Contract
| Path | Component | Implemented Functionality |
| :--- | :--- | :--- |
| `/onboarding` | `OnboardingPage` | First-visit-only 3-step setup (Welcome + JSON import, JLPT/Grades goal picker, 5-col known kanji grid) |
| `/` | `HomePage` | Ordered dashboard: greeting + >14d backup alert, due reviews, goal progress & streak, pinned daily kanji, Study List card, 5-week stats |
| `/library` | `KanjiListPage` | `漢字一覧` sticky header, `?filter=study-list` handoff, kana/romaji cross-level search, mobile sheet, batch grid, long-press multi-select + undo |
| `/kanji/:id` | `KanjiDetailPage` | Study Info + Practice (Guided Stroke Drag -> 5-question Quiz including Stroke Recall) |
| `/review` | `ReviewPage` | Flashcard-only 3-screen FSRS (`Overview` with session recap / `Question` / `Answer`), 90% recall target, `Again`/`Hard`/`Good`/`Easy` (`1`–`4`), single retry, undo, `Space` |
| `/quiz` | `QuizPage` | Mixed / Meaning / Reading / Word / Draw Kanji (`stroke-recall`) drills, sound toggle, missed queue |
| `/scanner` | `ScannerPage` | Regex CJK extractor, % known metric, bulk add unknown kanji, live KanjiVG preview |
| `/settings` | `SettingsPage` | Daily target, theme, quiz sound toggle, JSON backup export/import, reset |

## 2. Quiz Sound Effects (`src/presentation/hooks/soundEffects.ts`)
- Pure Web Audio API synthesizer using a lazily initialized `AudioContext` (no external audio downloads required; safe offline).
- `playCorrectSound(enabled)`: Ascending two-note chime (`C5 -> G5`) on correct MCQ answers or completed stroke pads.
- `playIncorrectSound(enabled)`: Soft muted low woodblock tone (`220Hz -> 150Hz`) on incorrect MCQ answers or missed strokes.
- `playStrokeMatchSound(enabled)`: Crisp brush click (`640Hz -> 740Hz`) when a drawn or dragged stroke locks into place.
- `playQuizCompleteSound(enabled)`: Warm four-note major arpeggio (`C5 -> E5 -> G5 -> C6`) upon finishing a quiz or per-kanji practice round.
- Controlled globally by `settings.soundEnabled` (default `true`, persisted in Dexie `settings` and toggleable from `QuizPage`, `KanjiPracticePanel`, and `SettingsPage`).

## 3. SVG Stroke Geometry & High-Tolerance Matching (`src/domain/services/geometry.ts`, `src/domain/services/strokeMatcher.ts`, `src/presentation/components/svgPathSampler.ts`)
- `geometry.ts`: Pure 2D polyline & angle math (`distanceBetween`, `polylineLength`, `resamplePolyline`, `meanDistance`, `getAngleAtSampleIndex`, `chordAngleDeg`, `angleDiffDeg`, `pointsToSvgPath`).
- `sampleSvgPath(d, sampleCount)`: Uses SVG path `getTotalLength()` and `getPointAtLength()` in `0..109` KanjiVG coordinates and passes points to `prepareTarget(...)` to cache a 16-point resampled polyline on each `SampledStroke`.
- `matchStroke` & `matchExpectedStroke`: Evaluates raw length (`minLengthRatio: 0.42`, dot forgiveness `< 16`), direction (`reverseMean`), clamped endpoint/curve tolerances (`max 25%` of `109`), chord angle on longer strokes (`>= 28`), and remaining strokes so out-of-order strokes return `'wrong-order'` and `StrokeRecallQuizPad` surfaces actionable feedback.

## 4. Guided Drag & Stroke Recall Pads (`GuidedStrokeDragPad.tsx`, `StrokeRecallQuizPad.tsx`, `StrokeArrowBadge.tsx`)
- `StrokeArrowBadge`: Renders a clean solid circle with a rotated white directional arrow and subtle SVG `feDropShadow` filter, shared across both interactive stroke pads.
- `GuidedStrokeDragPad`: Renders the vermilion `StrokeArrowBadge` drag handle at the start of the active stroke; dragging along the path paints the vermilion progress trail and advances through every stroke in order.
- `StrokeRecallQuizPad`: Starts blank without full-stroke ghost guides, displays only the vermilion `StrokeArrowBadge` (no starting line) at stroke 1's origin (`matchedCount === 0`) until the first stroke is matched, and snaps matched strokes into authentic KanjiVG `<path>` sumi ink. On the 3rd miss for the active stroke, reveals a dashed indigo hint path and indigo `StrokeArrowBadge` (`usedHint = true`).

## 5. Quiz & Per-Kanji Practice Generator (`src/domain/services/quizEngine.ts`, `src/application/usecases/RecordQuizActivityUseCase.ts`)
- `generateQuizQuestions(pool, allKanji, mode, questionCount)`: Generates shuffled questions across `kanji-to-meaning`, `meaning-to-kanji`, `word-meaning`, `word-reading`, and `stroke-recall` (or balanced `mixed` rounds).
- `generateSingleKanjiPracticeQuestions(entry, allKanji)`: Produces a focused 5-question practice quiz (`kanji-to-meaning`, `kanji-to-reading`, `word-meaning`, `word-reading`, and `stroke-recall`) rendered via `QuizQuestionCard` inside `KanjiPracticePanel`.
- `recordQuizCompletion(answeredCount)` and `recordKanjiPractice()` in `AppServicesContext` delegate to `RecordQuizActivityUseCase`, incrementing today's `activityLogs.reviewedCount` and updating streak without modifying SRS `kanjiProgress` intervals.

## 6. TanStack Query Stroke Caching (`src/presentation/hooks/useStrokes.ts`)
- `useStrokes(kanji)`: Wraps `getStrokes(kanji)` in `useQuery` (`queryKey: ['strokes', kanji ?? '']`, `staleTime: Infinity`, `gcTime: 30m`) serving `KanjiStrokePlayer`, `GuidedStrokeDragPad`, and `StrokeRecallQuizPad`.

## 7. Dynamic KanjiVG Stroke Loader (`src/infrastructure/static/KanjiVgStrokeRepository.ts`)
- `getKanjiCode(kanji)` & `parseKanjiVgSvg(svgText, code)`: Parses fetched SVG via `DOMParser` into stroke `<path>` and `<text>` coordinate data.
- `KanjiVgStrokeRepository.getStrokes(kanji)`: Resolves via Dexie `strokeCache` (`KanjiDexieDb`) -> jsDelivr KanjiVG CDN -> static fallback `/data/kanjivgStrokes.json`.

## 8. Onboarding Persistence & Goal Filtering (`src/domain/services/studyGoals.ts`, `src/application/usecases/CompleteOnboardingUseCase.ts`)
- `OnboardingRoute` in `src/presentation/App.tsx` redirects to `/` whenever `settings.onboardingCompleted` is `true`, ensuring `/onboarding` renders on first visit only.
- `LocalStorageSettingsRepository` stores user settings in `localStorage` (`kanji-go-settings`, migrating any legacy `kanji-go-onboarding` payload), while `IndexedDbProgressRepository` and `IndexedDbActivityRepository` persist progress and daily logs in IndexedDB via `KanjiDexieDb`.
- `STUDY_GOAL_DEFINITIONS` and `getKanjiForGoal(goalId, allKanji)` compute live goal counts from `kanjiList` (`/data/joyoKanji.json`), automatically hiding empty goals/tabs and grouping large goals (`> 30` kanji) by JLPT level or school grade in Step 3.
- `CompleteOnboardingUseCase.execute(goalId, 20, knownKanjiIds)` persists the selected goal, sets `dailyTarget = 20`, sets `onboardingCompleted = true`, and marks selected kanji `'mastered'` with `nextReviewAt` evenly distributed across 7–35 days.

## 9. Library Filtering, Sorting & Batch Grid (`src/domain/services/libraryFilterSort.ts`, `src/presentation/pages/KanjiListPage.tsx`)
- `katakanaToHiragana`, `hiraganaToRomaji`, and `matchesKanjiSearch` enable matching by kanji character, English meaning, hiragana, katakana, and Hepburn romaji regardless of active level filter.
- `getAvailableLevelOptions` computes supported JLPT and school grade options from `joyoKanji.json`, tagging the active user goal with `(your goal)` and defaulting the Library filter to it.
- `sortKanjiEntries` supports `learning-order`, `frequency`, `stroke-count`, and `recently-updated`, deterministically placing unranked or unreviewed kanji last.
- `KanjiListPage` renders tiles in batches of `60` via `IntersectionObserver` and preserves `query`, `level`, `status`, `sortBy`, `renderedCount`, and `scrollY` in `AppServicesContext.libraryView` across `/kanji/:id` visits.
- `bulkSetStatus` delegates to `MarkKanjiProgressUseCase.bulkMarkStatus`, makes all newly marked `learning` kanji due today (`addLocalDaysIso(now, 0)`) with unreviewed FSRS state so the daily review limit handles pacing, spreads `mastered` review dates across 7–35 days, clears `nextReviewAt` on `new`, and returns a `ProgressSnapshotEntry[]` consumed by `restoreProgressSnapshot` for `Undo`.

## 10. Home Dashboard, Streaks & Finish Estimates (`src/domain/services/homeStats.ts`, `src/domain/services/studyGoals.ts`, `src/presentation/pages/HomePage.tsx`, `src/presentation/components/StudyStatsSection.tsx`)
- `getCumulativeKanjiForGoal`: Resolves cumulative Home goal decks (`jlpt-n4` -> N5–N4, `jlpt-n3` -> N5–N3, `grade-2` -> Grades 1–2, `secondary` -> Grades 1–Secondary, etc.) while keeping `getKanjiForGoal` level-specific for Onboarding.
- `computeStreakStats`: Counts a day as active when `reviewedCount > 0 || learnedCount > 0` (also triggered when marking a `'new'` kanji as studied via `setStatus`), computing consecutive active days through today or yesterday.
- `selectTodaysKanji`: Pins `settings.dailyKanjiPick` for the full calendar day via `setDailyKanjiPick`; otherwise selects from `inStudyList` first, then unstudied (`'new'`) kanji in the cumulative active goal sorted by `learningOrder`.
- `computeGoalProgress` & `getNextGoalSuggestion`: Computes mastered count and completion % over the cumulative goal deck, congratulating the user on 100% completion and offering a one-tap switch to the next sequential goal.
- `computeFinishEstimate`: Returns `"Keep studying to see an estimate"` until at least 7 active study days are logged, after which it projects a completion date from observed pace.
- `shouldShowBackupReminder`: Evaluates whether `settings.lastBackupExportAt` (or earliest active study date when never exported) exceeds 14 days old.
- `StudyStatsSection`: Renders the 35-day (5-week) activity heatmap, JLPT level breakdown, and finish estimate, collapsing behind `Show more stats` on mobile (`< md`).

## 11. Flashcard Review Queue, FSRS Scheduler & End-of-Day States (`src/domain/services/scheduler.ts`, `src/domain/services/reviewScheduler.ts`, `src/application/usecases/SubmitReviewUseCase.ts`, `src/presentation/hooks/useFocusNow.ts`, `src/presentation/pages/ReviewPage.tsx`)
- `scheduler.ts`: Pure `ts-fsrs` wrapper configured with `request_retention: 0.9` (90% target recall) and day-level intervals (`enable_short_term: false`), exposing `newCard`, `review`, `previewReview`, `serializeFsrsCard`, `deserializeFsrsCard`, `ensureFsrsCard` (calibrating legacy records), and `formatIntervalDays`.
- `getDailyReviewedIds`, `getDailyExtraLimit`, `increaseDailyReviewLimit` & `recordDailyReviewedKanji`: Persist unique kanji IDs reviewed and any today-only `extraLimit` per local `YYYY-MM-DD` in `settings.dailyReviewTracker`, ignoring retries and resetting automatically when the date changes.
- `computeReviewDayState`: Pure selector shared by `ReviewPage` and `HomePage` computing `effectiveDailyLimit = dailyLimit + extraLimit` and returning `no-started`, `reviews-available`, `daily-goal-done` (with Anki-style preset/custom limit increment via `ExtraReviewLimitPicker` and `SubmitReviewUseCase.increaseDailyLimit`), or `all-caught-up` (including reviewed count today, streak, next review date & count, and `selectNextNewKanji` taking Study List `'new'` kanji first, then current goal).
- `useFocusNow`: Listens for window `focus` and `visibilitychange` events on `HomePage`, `ReviewPage`, and `StudyStatsSection` to refresh local date state immediately after midnight rollovers.
- `toLocalDateKey` & `isReviewDue`: Compares started kanji (`status !== 'new'`) against local `YYYY-MM-DD` calendar boundaries so reviews are never offered before their due date.
- `scheduleFlashcardReview` & `previewFlashcardRatings`: Computes live `Again` / `Hard` / `Good` / `Easy` interval previews and updates `fsrs` card memory state + local `nextReviewAt` (`Again` resets streak to `0` and status to `'learning'`; `Hard` / `Good` / `Easy` increment streak and mark `'mastered'` at streak `>= 3` or `Easy` with interval `>= 7d`; retry passes leave the schedule untouched). Manually marking a new kanji `Learning` schedules it due today (`addLocalDaysIso(now, 0)`) with an unreviewed FSRS state.
- `advanceReviewQueue` & `restoreReviewAnswer`: Re-queues an `Again` kanji once at the end as `{ isRetry: true }`, saves immediately after each answer, and restores prior schedule (including full FSRS card state), logs, daily review tracker, queue, and cursor on `Undo last answer`.
