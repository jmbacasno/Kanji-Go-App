# Kanji Go — Technical Specification

## 1. Routing Contract
| Path | Component | Implemented Functionality |
| :--- | :--- | :--- |
| `/onboarding` | `OnboardingPage` | First-visit-only 4-step setup (Welcome + JSON import, Display name & optional DOB, JLPT N5–N1 / All JLPT Kanji picker, 5-col known kanji grid) |
| `/` | `HomePage` | Ordered dashboard: personalized greeting + >14d backup alert, due reviews, goal progress & streak, pinned daily kanji, Study List card, 5-week stats |
| `/library` | `KanjiListPage` | `漢字一覧` sticky header, `?filter=study-list` handoff, kana/romaji cross-level search, mobile sheet, batch grid, long-press multi-select + undo |
| `/kanji/:character` | `KanjiDetailPage` | Study Info + Practice (Guided Stroke Drag -> 5-question Quiz including Stroke Recall) |
| `/review` | `ReviewPage` | Flashcard-only 3-screen FSRS (`Overview` with session recap / `Question` / `Answer`), 90% recall target, `Again`/`Hard`/`Good`/`Easy` (`1`–`4`), single retry, undo, `Space` |
| `/quiz` | `QuizPage` | Mixed / Meaning / Reading / Word / Draw Kanji (`stroke-recall`) drills, sound toggle, missed queue |
| `/scanner` | `ScannerPage` | Regex CJK extractor, % known metric, bulk add unknown kanji, live KanjiVG preview |
| `/settings` | `SettingsPage` | Profile (display name, DOB), daily review target, theme, quiz sound toggle, JSON backup export/import, Credits link, reset |
| `/credits` | `CreditsPage` | KanjiVG CC BY-SA 3.0 attribution, Google Fonts, datasets, open-source libraries & browser APIs with category filter |

## 2. Architecture Boundary Enforcement & Application Services (`eslint.config.mjs`, `src/application/services/*`, `src/presentation/utils/*`)
- `eslint.config.mjs` enforces `@typescript-eslint/no-restricted-imports` on `src/presentation/**/*.{ts,tsx}`:
  - `@/domain` and `@/domain/**` are restricted to `allowTypeImports: true` (`import type` only).
  - `@/infrastructure` and `@/infrastructure/**` imports are forbidden in `presentation/`.
- Runtime domain behaviors and defaults are exposed to `presentation/` exclusively through repository-backed application services in `src/application/services/*` (each injected with `UnitOfWork` from `src/domain/repositories/UnitOfWork.ts`):
  - `ReviewService.ts` (`getReviewDayState`, `previewRatings`, `advanceQueue`, `submitAnswer`, `restoreAnswer`, `increaseDailyLimit`).
  - `KanjiService.ts` (`getAll`, `getWithFilters` async library queries via `uow.kanji`, `uow.progress`, `uow.settings`).
  - `ProgressService.ts` (`getAll`, `markStatus`, `bulkMarkStatus`, `restoreSnapshot`, `toggleStudyList`, `addManyToStudyList`, `bulkAddToStudyList`).
  - `StudyDashboardService.ts` (`getActivityLogs`, `getHomeOverview`, `getStudyStats`, `pinDailyKanji` async queries via `uow`).
  - `ScannerService.ts` (`analyzeText` extracting unique CJK characters and resolving status/study-list flags via `uow.kanji` and `uow.progress`).
  - `UserService.ts` (`get`, `update` reading, trimming, and persisting profile fields via `uow.user`).
  - `SettingsService.ts` (`get`, `update` reading, merging, and persisting study preferences via `uow.settings`).
- UI labels, local date keys, locale date/interval formatting, greetings, font flags, and canvas stroke helpers live in `src/presentation/utils/`:
  - `dateKey.ts` (`toLocalDateKey` formatting local `YYYY-MM-DD` keys for hooks, formatters, and filenames).
  - `goalUi.ts` (`GOAL_LABELS`, `STUDY_GOAL_UI_OPTIONS`, `SETTINGS_GOAL_CHOICES`, level filter labels, cumulative goal scope captions).
  - `studyFormatters.ts` (`getTimeGreeting`, `formatIntervalDays`, `formatReviewDateLabel`, `estimateReviewMinutesLabel`, `formatFinishEstimateDate`).
  - `quizUi.ts` (`QUIZ_TYPE_LABELS`, prompt labels, Japanese typography flags, explanation formatting).
  - `themeHint.ts` (`writeThemeHint` mirroring `settings.theme` from Dexie into `localStorage` key `kanji-go-theme` solely as a synchronous pre-paint boot hint read by `index.html`; cleared on light mode or reset).
  - `geometry.ts`, `strokeMatcher.ts`, `svgPathSampler.ts` (2D polyline math, SVG path sampling, and client-side stroke matching).

## 3. Quiz Sound Effects (`src/presentation/hooks/soundEffects.ts`)
- Pure Web Audio API synthesizer using a lazily initialized `AudioContext` (no external audio downloads required; safe offline).
- `playCorrectSound(enabled)`: Ascending two-note chime (`C5 -> G5`) on correct MCQ answers or completed stroke pads.
- `playIncorrectSound(enabled)`: Soft muted low woodblock tone (`220Hz -> 150Hz`) on incorrect MCQ answers or missed strokes.
- `playStrokeMatchSound(enabled)`: Crisp brush click (`640Hz -> 740Hz`) when a drawn or dragged stroke locks into place.
- `playQuizCompleteSound(enabled)`: Warm four-note major arpeggio (`C5 -> E5 -> G5 -> C6`) upon finishing a quiz or per-kanji practice round.
- Controlled globally by `settings.soundEnabled` (default `true`, persisted in Dexie `settings` and toggleable from `QuizPage`, `KanjiPracticePanel`, and `SettingsPage`).

## 4. SVG Stroke Geometry & High-Tolerance Matching (`src/presentation/utils/geometry.ts`, `src/presentation/utils/strokeMatcher.ts`, `src/presentation/utils/svgPathSampler.ts`)
- `geometry.ts`: Pure 2D polyline & angle math (`distanceBetween`, `polylineLength`, `resamplePolyline`, `meanDistance`, `getAngleAtSampleIndex`, `chordAngleDeg`, `angleDiffDeg`).
- `svgPathSampler.ts`: Presentation SVG helper hosting `pointsToSvgPath` (SVG `d` serialization) and `sampleSvgPath(d, sampleCount)` (sampling via SVG DOM APIs and preparing `SampledStroke` via `strokeMatcher.prepareTarget`).
- `matchStroke` & `matchExpectedStroke`: Evaluates raw length (`minLengthRatio: 0.42`, dot forgiveness `< 16`), direction (`reverseMean`), clamped endpoint/curve tolerances (`max 25%` of `109`), chord angle on longer strokes (`>= 28`), and remaining strokes so out-of-order strokes return `'wrong-order'` and `StrokeRecallQuizPad` surfaces actionable feedback.

## 5. Guided Drag & Stroke Recall Pads (`GuidedStrokeDragPad.tsx`, `StrokeRecallQuizPad.tsx`, `StrokeArrowBadge.tsx`)
- `StrokeArrowBadge`: Renders a clean solid circle with a rotated white directional arrow and subtle SVG `feDropShadow` filter, shared across both interactive stroke pads.
- `GuidedStrokeDragPad`: Renders the vermilion `StrokeArrowBadge` drag handle at the start of the active stroke; dragging along the path paints the vermilion progress trail and advances through every stroke in order.
- `StrokeRecallQuizPad`: Starts blank without full-stroke ghost guides, displays only the vermilion `StrokeArrowBadge` (no starting line) at stroke 1's origin (`matchedCount === 0`) until the first stroke is matched, and snaps matched strokes into authentic KanjiVG `<path>` sumi ink. On the 3rd miss for the active stroke, reveals a dashed indigo hint path and indigo `StrokeArrowBadge` (`usedHint = true`).

## 6. Quiz & Per-Kanji Practice Service & Shared Session Hook (`src/application/services/QuizService.ts`, `src/presentation/hooks/useQuizSession.ts`)
- `QuizService.generateDeckQuiz({ poolFilter, mode, questionCount })`: Reads `KanjiRepository` and `ProgressRepository`, applies `all` / `needs-study` / `study-list` filtering, and builds shuffled `QuizQuestion` rounds across `kanji-to-meaning`, `meaning-to-kanji`, `word-meaning`, `word-reading`, and `stroke-recall` (or balanced `mixed` rounds).
- `QuizService.generateKanjiPracticeQuiz(character)`: Produces a focused 5-question practice quiz (`kanji-to-meaning`, `kanji-to-reading`, `word-meaning`, `word-reading`, and `stroke-recall`) on demand when transitioning from Guided Trace (`Start Quiz` / `Skip to Quiz`) or clicking `Retake Quiz` on the summary view.
- `useQuizSession`: Shared presentation hook powering both `QuizPage` and `KanjiPracticePanel` with unified answer handling, stroke-recall scoring, sound feedback, `1–4` / `Enter` / `Space` keyboard shortcuts, and completion callbacks.
- `QuizService.generateRetryQuiz({ characters, mode })`: Builds a focused retry round containing one shuffled question per unique missed kanji character in the current quiz mode.
- `useRecordQuizCompletion` (`src/presentation/hooks/useStudyMutations.ts`) delegates to `QuizService.recordCompletion(answeredCount, encounteredCharacters)`, incrementing today's `activityLogs.reviewedCount` (and `learnedCount` for newly tracked kanji), marking encountered `'new'` kanji as `'learning'` without modifying SRS review schedules, invalidating study queries via TanStack Query, and returning `newlyLearnedCharacters` for the **Your Progress** summary.

## 7. TanStack Query Stroke Caching (`src/presentation/hooks/useStrokes.ts`)
- `useStrokes(kanji)`: Wraps `getStrokes(kanji)` in `useQuery` (`queryKey: ['strokes', kanji ?? '']`, `staleTime: Infinity`, `gcTime: 30m`) serving `KanjiStrokePlayer`, `GuidedStrokeDragPad`, and `StrokeRecallQuizPad`.

## 8. Dynamic KanjiVG Stroke Loader & Seeders (`src/infrastructure/external/*`, `src/infrastructure/persistence/*`, `src/infrastructure/seeds/*`)
- `seedDatabase` (`src/composition.ts` `initialize()`): Idempotently runs `seedKanji` (joining `/data/kanji.json` and `/data/words.json`, seed version 2), `seedRadicals` (loading `/data/radicals.json` into `DexieClient.radicals`, seed version 1), and `seedComponents` (loading `/data/components.json` into `DexieClient.components` and `DexieClient.kanjiComponents`, seed version 1, with surrogate display overrides and `剝→剥` / `𠮟→叱` variant fallbacks) while tracking versions in `DexieClient.meta` (`key: 'seedState'`) inside Dexie v1.
- `createUnitOfWork` (`src/infrastructure/persistence/unitOfWork.ts`): Wires all eight repositories (`Kanji`, `Radicals`, `Components`, `Progress`, `Activity`, `StrokeCache`, `User`, `Settings`) from `persistence/dexie/*` into a single `UnitOfWork` repository bundle backed solely by IndexedDB (`KanjiGoTrackerDB`).
- `KanjiVgCdnClient.fetchStrokeData(code)`: Fetches and parses KanjiVG SVG `<path>` and `<text>` coordinate data via `DOMParser`.
- `StrokeService.getStrokes(kanji)` (`src/application/services/StrokeService.ts`): Resolves from `uow.strokeCache` (`DexieClient.strokeCache`) first, falling back to `StrokeProvider` (`KanjiVgCdnClient`) on miss and caching results in IndexedDB.

## 9. Onboarding Persistence & Goal Filtering (`src/domain/services/studyGoals.ts`, `src/presentation/utils/goalUi.ts`, `src/application/services/OnboardingService.ts`)
- `OnboardingRoute` in `src/presentation/App.tsx` redirects to `/` whenever `user.onboardingCompletedAt` is set, ensuring `/onboarding` renders on first visit only.
- `IndexedDbUserRepository` (`DexieClient.user`, singleton row `id: 'current'`) stores user profile & metadata (`displayName`, `dateOfBirth`, `onboardingCompletedAt`, `lastBackupExportAt`) and `IndexedDbSettingsRepository` (`DexieClient.settings`, singleton row `id: 'current'`) stores study preferences (`goalType`, `dailyReviewTarget`, `theme`, `soundEnabled`), with `IndexedDbKanjiRepository`, `IndexedDbProgressRepository`, and `IndexedDbActivityRepository` persisting the seeded kanji catalog, progress, and daily logs in the same `KanjiGoTrackerDB` database as the single source of truth.
- `STUDY_GOAL_UI_OPTIONS` (UI labels/subtitles for `jlpt-n5`–`jlpt-n1` and `all-jlpt`) paired with `OnboardingService.getGoalOptions()` (queried via TanStack Query in `OnboardingPage`) compute live goal counts from IndexedDB-seeded kanji, automatically hiding empty goals and grouping `all-jlpt` by JLPT level in Step 4.
- `OnboardingService.completeOnboarding({ displayName, dateOfBirth, goalType, dailyReviewTarget: 20, knownCharacters })` saves profile fields and `onboardingCompletedAt` on `UserRecord`, persists the selected goal and `dailyReviewTarget = 20` on `Settings`, and marks selected kanji `'mastered'` with `nextReviewAt` evenly distributed across 7–35 days.

## 10. Library Filtering, Sorting & Batch Grid (`src/application/services/KanjiService.ts`, `src/presentation/pages/KanjiListPage.tsx`)
- `KanjiService.getWithFilters(filters)` reads `KanjiRepository`, `RadicalRepository`, `ComponentRepository`, `ProgressRepository`, and `SettingsRepository` to compute `levelOptions`, `radicalOptions` (used Kangxi radicals ordered by stroke count then radical number with kanji counts), `componentOptions` (KRADFILE parts ordered by stroke count with live co-occurrence counts across all levels when unselected or narrowed to active matches), `defaultLevel`, `totalCount`, and filtered/sorted `items` matching by kanji character, English meaning, hiragana, katakana, Hepburn romaji, primary radical, and multi-select AND components (filtering across all levels when search, radical, or components are active).
- `getAvailableLevelOptions` computes supported JLPT options (`{ value, count, isUserGoal }`) from IndexedDB-seeded kanji, and `goalUi.formatLevelFilterOptionLabel` formats the active user goal suffix (`(your goal)`).
- `sortKanjiEntries` supports `frequency`, `stroke-count`, and `recently-updated`, deterministically placing unranked or unreviewed kanji last (breaking ties by strokes, grade, and Unicode).
- `KanjiListPage` executes `kanjiService.getWithFilters` asynchronously via TanStack Query (`useQuery` with `placeholderData: keepPreviousData`, keyed on `queryKeys.kanjiLibrary` and active filters including `studyList: 'all' | 'in' | 'not-in'`, `radical`, and `components`), renders tiles in batches of `60` via `IntersectionObserver`, and preserves `query`, `level`, `status`, `studyList`, `radical`, `components`, `sortBy`, `renderedCount`, and `scrollY` in Zustand (`useUiStore`) across `/kanji/:character` visits. Desktop uses toolbar `Radical` and `Components` popovers and mobile uses `Radical` and `Parts` tabs inside `LibraryFilterSheet` (with a live preview query inside `Parts`), sharing `RadicalPickerPanel` and `ComponentPickerPanel` (with `?radical=` and `?component=` deep-link support from `KanjiDetailPage`).
- `useBulkSetStatus` delegates to `ProgressService.bulkMarkStatus`: newly marked `learning` kanji are due today (`addLocalDaysIso(now, 0)`) only when already in the Study List (`inStudyList === true`), spreads `mastered` review dates across 7–35 days, clears `nextReviewAt` on `new`, and returns a `ProgressSnapshotEntry[]` consumed by `useRestoreProgressSnapshot` for `Undo`. `useBulkAddToStudyList` (and `useToggleStudyList` / `useAddManyToStudyList`) automatically marks added kanji `learning`, schedules them due today, and returns a `ProgressSnapshotEntry[]` for `Undo`.

## 11. Home Dashboard, Streaks & Finish Estimates (`src/application/services/StudyDashboardService.ts`, `src/domain/services/homeStats.ts`, `src/presentation/pages/HomePage.tsx`, `src/presentation/components/StudyStatsSection.tsx`)
- `StudyDashboardService.getHomeOverview(now)` and `getStudyStats(now, remainingInGoal)` run asynchronously via TanStack Query (`useQuery` with `placeholderData: keepPreviousData`, keyed on `queryKeys.homeOverview` / `queryKeys.studyStats`), reading directly from `KanjiRepository`, `ProgressRepository`, `ActivityRepository`, and `SettingsRepository`.
- `getCumulativeKanjiForGoal`: Resolves cumulative Home goal decks (`jlpt-n4` -> N5–N4, `jlpt-n3` -> N5–N3, `jlpt-n2` -> N5–N2, `jlpt-n1`/`all-jlpt` -> N5–N1) while keeping `getKanjiForGoal` level-specific for Onboarding; `normalizeGoalType` validates supported JLPT goal IDs and falls back to `'jlpt-n5'`.
- `computeStreakStats`: Counts a day as active when `reviewedCount > 0 || learnedCount > 0` (also triggered when marking a `'new'` kanji as studied via `setStatus`), computing consecutive active days through today or yesterday.
- `selectTodaysKanji`: Pins `activityLogs[todayKey].dailyKanjiPick` for the full calendar day via `StudyDashboardService.pinDailyKanji` (`setDailyKanjiPick`); otherwise selects from `inStudyList` first, then unstudied (`'new'`) kanji in the cumulative active goal sorted by frequency (unranked last), strokes, grade, and Unicode.
- `computeGoalProgress` & `getNextGoalSuggestion`: Computes mastered count and completion % over the cumulative goal deck, congratulating the user on 100% completion and offering a one-tap switch to the next sequential goal.
- `computeFinishEstimate`: Returns structured status (`'completed'`, `'insufficient-data'` until `7` active days, or `'estimated'` with `targetDateKey`) formatted by `StudyStatsSection` using `studyFormatters.formatFinishEstimateDate`.
- `shouldShowBackupReminder`: Evaluates whether `user.lastBackupExportAt` (or earliest active study date when never exported) exceeds 14 days old.
- `StudyStatsSection`: Renders the 35-day (5-week) activity heatmap, JLPT level breakdown, and finish estimate, collapsing behind `Show more stats` on mobile (`< md`).

## 12. Flashcard Review Queue, FSRS Scheduler & End-of-Day States (`src/domain/services/scheduler.ts`, `src/domain/services/reviewScheduler.ts`, `src/application/services/ReviewService.ts`, `src/presentation/hooks/useFocusNow.ts`, `src/presentation/pages/ReviewPage.tsx`)
- `scheduler.ts`: Pure `ts-fsrs` wrapper configured with `request_retention: 0.9` (90% target recall) and day-level intervals (`enable_short_term: false`), exposing `newCard`, `review`, `previewReview`, `serializeFsrsCard`, `deserializeFsrsCard`, and `ensureFsrsCard` (calibrating legacy records).
- `getDailyReviewedIds`, `getDailyExtraLimit`, `increaseDailyReviewLimit` & `recordDailyReviewedKanji`: Persist unique kanji characters reviewed (`reviewedCharacters`) and any today-only `extraReviewLimit` per local `YYYY-MM-DD` directly on `ActivityLogRecord`, ignoring retries and resetting naturally on each new dateKey.
- `ReviewService.getReviewDayState`: Repository-backed query shared by `ReviewPage` and `HomePage` via TanStack Query (`queryKey: [...queryKeys.reviewDayState, todayKey]`), computing `effectiveDailyLimit = dailyLimit + extraLimit` and returning `no-started`, `reviews-available`, `daily-goal-done` (with Anki-style preset/custom limit increment via `ExtraReviewLimitPicker`'s local `getExtraReviewPresetOptions` helper and `ReviewService.increaseDailyLimit`), or `all-caught-up` (including reviewed count today, streak, `nextReviewDateKey` & count formatted via `studyFormatters.formatReviewDateLabel`, and `selectNextNewKanji` taking Study List `'new'` kanji first, then current goal).
- `useFocusNow`: Listens for window `focus` and `visibilitychange` events on `HomePage`, `ReviewPage`, and `StudyStatsSection` to refresh local date state immediately after midnight rollovers.
- `toLocalDateKey` & `isReviewDue`: Gates review queue membership on `inStudyList === true` (regardless of `status`) and compares `nextReviewAt` against local `YYYY-MM-DD` calendar boundaries so reviews are never offered before their due date (`src/presentation/utils/dateKey.ts` provides the UI-side formatter).
- `scheduleFlashcardReview` & `previewFlashcardRatings` (exposed via `ReviewService.previewRatings`): Computes live numeric `Again` / `Hard` / `Good` / `Easy` day previews (formatted in UI via `studyFormatters.formatIntervalDays`) and updates `fsrs` card memory state + local `nextReviewAt` (`Again` resets streak to `0` and status to `'learning'`; `Hard` / `Good` / `Easy` increment streak and mark `'mastered'` at streak `>= 3` or `Easy` with interval `>= 7d`; retry passes leave the schedule untouched). Adding a kanji to the Study List marks it `'learning'` and schedules it due today (`addLocalDaysIso(now, 0)`); manually marking `'learning'` outside the Study List leaves `nextReviewAt` unset.
- `advanceQueue` & `restoreAnswer`: Re-queues an `Again` kanji once at the end as `{ isRetry: true }`, saves immediately after each answer, and restores prior schedule (including full FSRS card state), logs, daily review tracker, queue, and cursor on `Undo last answer`.
- For the complete status-transition matrix and Study List gating rules across all routes, see [`requirements.md` §3](./requirements.md#3-status-transitions--study-list-rules) and [`flows.md` §8](./flows.md#8-mastery-status-transitions--study-list-flow).
