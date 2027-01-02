# Kanji Go — System & Architecture Design

> See [`flows.md`](./flows.md) for detailed Mermaid flowcharts and state transitions covering Review, Quiz, Onboarding, Home, Library, Kanji Detail/Practice, Scanner, and Settings.

## 1. Relaxed Clean Architecture Layout

Kanji Go follows Relaxed Clean Architecture with ESLint-enforced one-way dependencies:

```text
public/data/
  kanji.json                 # 2,383-kanji dataset
  words.json                 # 7,811-word vocabulary dataset joined at seed time
  radicals.json              # 214 Kangxi radicals with meanings and variants
  components.json            # 253 structured kanji components (display, strokes, meanings)
  kanjiComponents.json       # jmdict-simplified KRADFILE kanji decomposition mapping
src/
  domain/                    # Zero external, React, DOM, UI copy, or storage imports
    entities/                # kanji, progress, user, quiz, reviewLog, stroke
    services/                # Pure business rules & FSRS scheduling
  application/               # Imports domain only
    dtos/                    # BackupFileDto.ts (JSON backup schema & validation)
    ports/                   # External & persistence port interfaces
      repositories/          # Async repository interfaces & UnitOfWork bundle
      providers/             # StrokeProvider interface
    services/                # KanjiService, StrokeService, StudyDashboardService, ScannerService, ProgressService, ReviewService, OnboardingService, QuizService, BackupService, UserService
  infrastructure/            # Persistence, external clients, and dataset seeders
    persistence/
      dexie/                 # DexieClient and IndexedDb repositories (Kanji, Radicals, Components, Progress, QuizHistory, ReviewLogs, StrokeCache, User)
      unitOfWork.ts          # Wires Dexie repositories into UnitOfWork
    external/                # BundledKanjiStrokeProvider (implements StrokeProvider)
    seeds/                   # seedDatabase, seedKanji, seedRadicals, seedComponents
  presentation/              # Consumes repository-backed application services via React Context; type-only imports from domain
    pages/                   # HomePage, KanjiListPage, KanjiDetailPage, SettingsPage, CreditsPage, OnboardingPage, ReviewPage, QuizPage, ScannerPage
    components/              # AppShell, StatusIndicator, Stroke players/pads, QuizQuestionCard, StudyStatsSection
      ui/
        primitives/          # shadcn-styled React Aria primitives (button, card, field, input, input-group, select)
    hooks/                   # useAppServices, useAppData, useStudyMutations, queryKeys, useFocusNow, useQuizSession, useStrokes, soundEffects
    stores/                  # useUiStore (Zustand store for ephemeral UI state like library filters/scroll)
    utils/                   # cn, goalUi, studyFormatters, quizUi, themeHint, geometry, strokeMatcher, svgPathSampler
    context/                 # AppServicesContext & AppServicesProvider (DI-only container)
    styles/
      global.css             # Tailwind v4 + shadcn default oklch theme tokens & React Aria animations
  shared/                    # Pure general utilities shared across layers (no layer/React/DOM/storage imports)
    utils/                   # collections (shuffleArray, groupBy, indexBy, countBy), date (toLocalDateKey, parseTimestamp), unicode (hex code helpers)
  composition.ts             # Composition root factory wiring repositories & application services
  main.tsx                   # Entry point bootstrapping QueryClientProvider & AppServicesProvider
```

### Dependency Rules
1. `domain/` imports nothing from `application/`, `infrastructure/`, `presentation/`, React, DOM, UI strings/locale formatting, or browser storage.
2. `application/` imports only from `domain/` and `application/dtos/`, exposing port interfaces (`application/ports/*`) and cohesive repository-backed application services (`application/services/*`).
3. `infrastructure/` implements async `application/ports/` interfaces using Dexie IndexedDB and static JSON fetches.
4. `presentation/` imports runtime behaviors exclusively from `application/` (services via `useAppServices`) and UI helpers from `presentation/utils/`. Only `import type` is permitted from `domain/`, and direct `infrastructure/` imports are forbidden (enforced via `@typescript-eslint/no-restricted-imports` in `eslint.config.mjs`).
5. `shared/` imports nothing from `domain/`, `application/`, `infrastructure/`, `presentation/`, React, DOM, or browser storage (enforced via `@typescript-eslint/no-restricted-imports` in `eslint.config.mjs`).
6. Only `src/composition.ts` and `src/main.tsx` wire concrete classes into the application.

## 2. Data Flow Diagram
```mermaid
flowchart LR
  Main["src/main.tsx"] --> Comp["src/composition.ts"]
  Comp --> Ctx["AppServicesProvider (DI-only Context)"]
  Ctx --> Pages["presentation/pages/*"]
  Pages --> Hooks["TanStack Query hooks + Zustand useUiStore"]
  Pages --> Utils["presentation/utils/* (UI formatting, dates & labels)"]
  Pages --> AppServices["application/services/*"]
  AppServices --> Domain["domain/services/* (pure logic)"]
  AppServices --> UoW["application/ports/repositories/UnitOfWork"]
  AppServices --> StrokePort["application/ports/providers/StrokeProvider"]
  UoW -. implemented by .-> PersistenceUoW["infrastructure/persistence/unitOfWork.ts"]
  StrokePort -. implemented by .-> StrokeBundle["external/BundledKanjiStrokeProvider (/data/kanji-strokes.json)"]
  PersistenceUoW --> IDB["persistence/dexie/* (Kanji, Progress, QuizHistory, ReviewLogs, StrokeCache, User)"]
  IDB --> DexieClient["DexieClient (IndexedDB + meta)"]
  Comp --> Seeds["infrastructure/seeds/* (startup seedDatabase)"]
  Seeds --> IDB
  Seeds --> PublicData["public/data/*.json"]
```

## 3. Entity-Relationship Diagram
```mermaid
erDiagram
  USER {
    string displayName
    string onboardingCompletedAt
    string lastBackupExportAt
    string goalType
    number dailyReviewTarget
    string theme
    boolean soundEnabled
  }
  KANJI {
    string character PK
    string unicode
    string level
    number strokes
    number grade
    number frequency
    string radical
    json onyomi
    json kunyomi
    json nanori
    json meanings
    json words
  }
  RADICALS {
    string radical PK
    number radicalNumber
    number strokes
    json meanings
    json variants
  }
  COMPONENTS {
    string component PK
    number componentNumber
    string display
    number radicalNumber
    number strokes
    json meanings
  }
  KANJI_COMPONENTS {
    string character PK
    json components
  }
  KANJI_PROGRESS {
    string character PK
    string masteryStatus
    boolean isInStudyList
    string lastPracticedAt
    json fsrsCard
  }
  QUIZ_HISTORY {
    number id PK
    string sessionId
    string character
    string quizSource
    string quizType
    boolean isCorrect
    number answeredAt
  }
  REVIEW_LOGS {
    number id PK
    string character
    string rating
    number reviewedAt
    boolean isRetry
    number stateBefore
    number intervalBefore
    number intervalAfter
    number durationMs
  }
  STROKE_CACHE {
    string character PK
    string code
    json paths
    json nums
    string cachedAt
  }

  USER ||--o{ KANJI_PROGRESS : configures_target
  KANJI ||--o{ QUIZ_HISTORY : tracks_answers
  KANJI ||--o{ REVIEW_LOGS : logs_reviews
```
