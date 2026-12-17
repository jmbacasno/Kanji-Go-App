# Kanji Go — System & Architecture Design

> See [`flows.md`](./flows.md) for detailed Mermaid flowcharts and state transitions covering Review, Quiz, Onboarding, Home, Library, Kanji Detail/Practice, Scanner, and Settings.

## 1. Project Structure
- `src/App.tsx`: `QueryClientProvider` (TanStack Query), React Router setup (8 routes), `.dark` class synchronization, `RootRoute`, and `OnboardingRoute` first-visit-only redirect guard.
- `src/components/AppShell.tsx`: Responsive chrome (left sidebar on desktop, 5-tab bottom bar + `More` drawer on mobile).
- `src/components/StatusIndicator.tsx`: Dual-coded status indicator (`new`, `learning`, `mastered`) combining icon + text + color.
- `src/components/KanjiStrokePlayer.tsx`: KanjiVG SVG stroke animation player powered by `useStrokes` and `StrokePlayerCanvas`.
- `src/components/StrokeArrowBadge.tsx`: Simplified directional stroke guide marker (solid circle, white arrow, subtle SVG drop shadow) shared by guided drag and stroke recall pads.
- `src/components/GuidedStrokeDragPad.tsx`: Interactive KanjiVG guided stroke pad where users drag a directional arrow handle along each stroke.
- `src/components/StrokeRecallQuizPad.tsx`: Blind stroke recall pad showing the starting guide only before the first stroke, snapping matched strokes into crisp KanjiVG ink, and revealing a dashed arrow hint on the 3rd miss.
- `src/components/QuizQuestionCard.tsx`: Shared active question renderer supporting both 4-option multiple choice and `StrokeRecallQuizPad` across `QuizPage` and `KanjiPracticePanel`.
- `src/components/KanjiPracticePanel.tsx`: Stepped per-kanji practice flow (`Guided Stroke Drag` -> `5-Question Quiz` including `Stroke Recall` -> `Summary`).
- `src/components/LibraryFilterSheet.tsx`: Mobile bottom sheet for staging and applying Library level/status filters and sort order (`Reset` and `Apply`).
- `src/components/StudyStatsSection.tsx`: 5-week interactive activity heatmap, JLPT level progress bars, total reviews, and 7-day-gated estimated finish date embedded on `HomePage` (collapsed behind `Show more stats` on mobile).
- `src/hooks/useFocusNow.ts`: Window `focus` and `visibilitychange` hook refreshing `now` and local `todayKey` so date rollovers recalculate immediately.
- `src/hooks/useStrokes.ts`: TanStack Query hook (`['strokes', kanji]`) caching stroke data in memory (`staleTime: Infinity`, `gcTime: 30m`).
- `src/data/`: `joyoKanji.json` (static 183-kanji dataset with grade, optional JLPT level, frequency rank, and stroke count), `kanjiDataset.ts` (typed loader & lookup map), `studyGoals.ts` (JLPT, School grades, and All Jōyō goal definitions & dynamic deck filters), and `kanjivgStrokes.ts` (offline fallback SVG stroke data).
- `src/db/kanjiDb.ts`: Dexie IndexedDB database (`KanjiGoTrackerDB` v2 with `settings`, `progress`, `activityLogs`, and `strokeCache`).
- `src/services/homeStats.ts`: Pure streak computation, all-day Today's Kanji selector, goal progress & next-goal suggestion, 7-day finish estimate, and >14-day backup reminder helpers, covered by Vitest tests (`homeStats.test.ts`).
- `src/services/kanjiEngine.ts`: Pure board summary, review-day spreading, text scanner extraction, and backup JSON validation.
- `src/services/reviewScheduler.ts`: Pure local-date due evaluation, overdue-first daily-limited queue builder, `1/3/7/14/30` day SRS intervals, streak-3 mastery, single end-of-session retry advancing, and next-review formatting, covered by Vitest tests (`reviewScheduler.test.ts`).
- `src/services/libraryFilterSort.ts`: Pure kana/romaji search, dynamic supported level derivation, cross-level filtering (including `studyListOnly`), and sort functions (unranked last), covered by Vitest tests (`libraryFilterSort.test.ts`).
- `src/services/quizEngine.ts`: Shared question generator powering `/quiz` (including `stroke-recall`) and per-kanji practice mini-quizzes.
- `src/services/strokeMatcher.ts`: SVG path sampling (`getTotalLength` / `getPointAtLength`), tangent arrow angle calculation, and high-tolerance stroke matching.
- `src/services/soundEffects.ts`: Zero-dependency Web Audio API synthesizer for quiz answer chimes, stroke snap clicks, and completion fanfares.
- `src/services/kanjiStrokeService.ts`: KanjiVG loader checking Dexie `strokeCache`, jsDelivr KanjiVG CDN (`DOMParser`), and offline fallback.
- `src/store/useKanjiStore.ts`: Zustand store using `persist` (`localStorage` key `kanji-go-onboarding` for `settings` including `onboardingCompleted`, `dailyKanjiPick`, and `lastBackupExportAt`), in-memory `libraryView` navigation state, bulk status updates with review spreading + undo snapshots, and Dexie IndexedDB synchronization.
- `src/pages/`: `OnboardingPage`, `HomePage`, `LibraryPage`, `KanjiDetailPage`, `ReviewPage`, `QuizPage`, `ScannerPage`, `SettingsPage`.

## 2. Data Flow Diagram
```mermaid
flowchart LR
  Router["React Router (8 Pages)"] --> Shell["AppShell (Sidebar / Mobile Bar)"]
  Shell --> Pages["Home / Library / Detail (+ Practice) / Review / Quiz / Scanner / Settings"]
  Pages --> Store["Zustand Store (useKanjiStore)"]
  Pages --> QuizSvc["quizEngine (Deck Quiz & Per-Kanji Mini-Quiz)"]
  Pages --> Audio["soundEffects (Web Audio API)"]
  Store --> Engine["kanjiEngine (SRS / Scanner / Validator)"]
  Store <--> Dexie["Dexie (KanjiGoTrackerDB v2 / IndexedDB)"]
  Pages --> Pads["KanjiStrokePlayer / GuidedStrokeDragPad / StrokeRecallQuizPad"]
  Pads --> Matcher["strokeMatcher (SVG Path Sampling & Tolerance Check)"]
  Pads --> Query["TanStack Query (useStrokes)"]
  Query --> StrokeSvc["kanjiStrokeService (DOMParser)"]
  StrokeSvc <--> Dexie
  StrokeSvc <--> CDN["jsDelivr KanjiVG CDN"]
  StrokeSvc -. "Offline Fallback" .-> Fallback["Bundled kanjivgStrokes.ts"]
```

## 3. Entity-Relationship Diagram
```mermaid
erDiagram
  USER_SETTINGS {
    string key PK
    boolean onboardingCompleted
    string goalType
    number dailyTarget
    string theme
    number streakDays
    string lastStudyDate
    boolean soundEnabled
    string lastBackupExportAt
    json dailyKanjiPick
    json dailyReviewTracker
  }
  KANJI_PROGRESS {
    string kanjiId PK
    string status
    number correctCount
    number attemptCount
    number intervalDays
    string nextReviewAt
    string lastReviewedAt
    boolean inStudyList
  }
  ACTIVITY_LOGS {
    string dateKey PK
    number reviewedCount
    number learnedCount
  }
  STROKE_CACHE {
    string code PK
    json paths
    json nums
    string cachedAt
  }

  USER_SETTINGS ||--o{ ACTIVITY_LOGS : drives_streak
  USER_SETTINGS ||--o{ KANJI_PROGRESS : configures_target
```
