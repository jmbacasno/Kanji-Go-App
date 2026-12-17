# Kanji Go — System & Architecture Design

> See [`flows.md`](./flows.md) for detailed Mermaid flowcharts and state transitions covering Review, Quiz, Onboarding, Home, Library, Kanji Detail/Practice, Scanner, and Settings.

## 1. Clean Architecture Layout

Kanji Go follows lightweight Clean Architecture with strict one-way dependencies:

```text
public/data/
  joyoKanji.json             # Static 183-kanji Jōyō deck
  kanjivgStrokes.json        # Offline KanjiVG fallback strokes
src/
  domain/                    # Zero external, React, DOM, or storage imports
    entities/                # kanji, progress, settings, activity, quiz, stroke
    repositories/            # Async repository interfaces only
    services/                # Pure business logic + Vitest unit tests
  application/               # Imports domain only
    dtos/                    # BackupFileDto.ts (JSON backup schema & validation)
    usecases/                # MarkKanjiProgressUseCase, SubmitReviewUseCase, CompleteOnboardingUseCase, RecordQuizActivityUseCase, BackupUseCases
  infrastructure/            # Implements domain repository interfaces
    persistence/
      indexeddb/             # KanjiDexieDb, IndexedDbProgressRepository, IndexedDbActivityRepository
      localstorage/          # LocalStorageSettingsRepository
    static/                  # StaticKanjiRepository, KanjiVgStrokeRepository
  presentation/              # Consumes services via React Context only (no infrastructure imports)
    pages/                   # HomePage, KanjiListPage, KanjiDetailPage, SettingsPage, OnboardingPage, ReviewPage, QuizPage, ScannerPage
    components/              # AppShell, StatusIndicator, Stroke players/pads, QuizQuestionCard, StudyStatsSection, svgPathSampler
    hooks/                   # useAppServices, useFocusNow, useStrokes, soundEffects
    context/                 # AppServicesContext & AppServicesProvider
    theme/                   # theme.css (Washi Light & Sumi Dark tokens)
  composition.ts             # Composition root factory wiring repositories & use cases
  main.tsx                   # Entry point bootstrapping createAppServices() into AppServicesProvider
```

### Dependency Rules
1. `domain/` imports nothing from `application/`, `infrastructure/`, `presentation/`, React, DOM, or browser storage.
2. `application/` imports only from `domain/` and `application/dtos/`.
3. `infrastructure/` implements async `domain/repositories/` interfaces using Dexie IndexedDB, `localStorage`, and static JSON fetches.
4. `presentation/` accesses services exclusively via React Context (`useAppServices`) and never imports `infrastructure/`.
5. Only `src/composition.ts` and `src/main.tsx` wire concrete classes into the application.

## 2. Data Flow Diagram
```mermaid
flowchart LR
  Main["src/main.tsx"] --> Comp["src/composition.ts"]
  Comp --> Ctx["AppServicesProvider (Context)"]
  Ctx --> Pages["presentation/pages/*"]
  Pages --> Hooks["useAppServices / useFocusNow / useStrokes"]
  Pages --> UC["application/usecases/*"]
  UC --> Domain["domain/services/*"]
  UC --> Repos["domain/repositories/* (async interfaces)"]
  Repos -. implemented by .-> IDB["IndexedDbProgress/ActivityRepository (Dexie)"]
  Repos -. implemented by .-> LS["LocalStorageSettingsRepository"]
  Repos -. implemented by .-> Static["StaticKanjiRepository / KanjiVgStrokeRepository"]
  Static --> PublicData["public/data/*.json + KanjiVG CDN"]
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
