# Kanji Go — System & Architecture Design

> See [`flows.md`](./flows.md) for detailed Mermaid flowcharts and state transitions covering Review, Quiz, Onboarding, Home, Library, Kanji Detail/Practice, Scanner, and Settings.

## 1. Relaxed Clean Architecture Layout

Kanji Go follows Relaxed Clean Architecture with ESLint-enforced one-way dependencies:

```text
public/data/
  joyoKanji.json             # Static 183-kanji Jōyō deck
  kanjivgStrokes.json        # Offline KanjiVG fallback strokes
src/
  domain/                    # Zero external, React, DOM, UI copy, or storage imports
    entities/                # kanji, progress, settings, activity, quiz, stroke
    repositories/            # Async repository interfaces only
    services/                # Pure business rules & FSRS scheduling
  application/               # Imports domain only
    dtos/                    # BackupFileDto.ts (JSON backup schema & validation)
    usecases/                # KanjiUseCases, StudyDashboardUseCases, ScannerUseCases, MarkKanjiProgressUseCase, ReviewUseCases, CompleteOnboardingUseCase, QuizUseCases, BackupUseCases
  infrastructure/            # Storage/network clients, pure CRUD repositories, and dataset seeders
    clients/                 # DexieClient (IndexedDB), LocalStorageClient, KanjiVgCdnClient
    repositories/            # IndexedDbKanjiRepository, IndexedDbProgressRepository, IndexedDbActivityRepository, IndexedDbStrokeCacheRepository, LocalStorageSettingsRepository, KanjiVgStrokeRepository
    seeds/                   # seedDatabase, seedKanji, seedStrokeCache, seedState
  presentation/              # Consumes repository-backed use cases via React Context; type-only imports from domain
    pages/                   # HomePage, KanjiListPage, KanjiDetailPage, SettingsPage, CreditsPage, OnboardingPage, ReviewPage, QuizPage, ScannerPage
    components/              # AppShell, StatusIndicator, Stroke players/pads, QuizQuestionCard, StudyStatsSection, ExtraReviewLimitPicker
    hooks/                   # useAppServices, useFocusNow, useQuizSession, useStrokes, soundEffects
    utils/                   # dateKey, goalUi, studyFormatters, quizUi, geometry, strokeMatcher, svgPathSampler
    context/                 # AppServicesContext & AppServicesProvider
    theme/                   # theme.css (Washi Light & Sumi Dark tokens)
  composition.ts             # Composition root factory wiring repositories & use cases
  main.tsx                   # Entry point bootstrapping createAppServices() into AppServicesProvider
```

### Dependency Rules
1. `domain/` imports nothing from `application/`, `infrastructure/`, `presentation/`, React, DOM, UI strings/locale formatting, or browser storage.
2. `application/` imports only from `domain/` and `application/dtos/`, exposing cohesive repository-backed use cases (`application/usecases/*`).
3. `infrastructure/` implements async `domain/repositories/` interfaces using Dexie IndexedDB, `localStorage`, and static JSON fetches.
4. `presentation/` imports runtime behaviors exclusively from `application/` (use cases via `useAppServices`) and UI helpers from `presentation/utils/`. Only `import type` is permitted from `domain/`, and direct `infrastructure/` imports are forbidden (enforced via `@typescript-eslint/no-restricted-imports` in `eslint.config.mjs`).
5. Only `src/composition.ts` and `src/main.tsx` wire concrete classes into the application.

## 2. Data Flow Diagram
```mermaid
flowchart LR
  Main["src/main.tsx"] --> Comp["src/composition.ts"]
  Comp --> Ctx["AppServicesProvider (Context)"]
  Ctx --> Pages["presentation/pages/*"]
  Pages --> Hooks["useAppServices / useFocusNow / useStrokes"]
  Pages --> Utils["presentation/utils/* (UI formatting, dates & labels)"]
  Pages --> UseCases["application/usecases/*"]
  UseCases --> Domain["domain/services/* (pure logic)"]
  UseCases --> Repos["domain/repositories/* (async interfaces)"]
  Repos -. implemented by .-> IDB["IndexedDb Kanji / Progress / Activity / StrokeCache Repositories"]
  Repos -. implemented by .-> LS["LocalStorageSettingsRepository"]
  Repos -. implemented by .-> StrokeRepo["KanjiVgStrokeRepository"]
  IDB --> DexieClient["DexieClient (IndexedDB)"]
  LS --> LSClient["LocalStorageClient"]
  StrokeRepo --> IDB
  StrokeRepo --> CdnClient["KanjiVgCdnClient (KanjiVG CDN)"]
  Comp --> Seeds["infrastructure/seeds/* (startup seedDatabase)"]
  Seeds --> IDB
  Seeds --> PublicData["public/data/*.json"]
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
  KANJI {
    string id PK
    string character UK
    string unicode
    number strokeCount
    string jlptLevel
    number grade
    number learningOrder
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
