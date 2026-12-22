# 漢字ゴー — Kanji Go

An interactive, local-first Japanese Jōyō kanji progress tracker featuring KanjiVG stroke animations, guided stroke tracing, blind stroke recall, spaced-repetition flashcards, and practice quizzes—all saved directly on your device with no account required.

## Features

- **First-Visit Onboarding (`/onboarding`)**: Choose a JLPT (`N5`–`N1`, `All Jōyō`) or School Grade (`Grades 1–6`, `Secondary school`, `All Jōyō`) goal, mark kanji you already know (with initial reviews spread over several weeks), or restore from a JSON backup.
- **Home Dashboard (`/`)**: Time-of-day greeting, live daily review card synced with the Review page, accumulative goal progress and daily streak, pinned all-day **Today's kanji**, Study List shortcuts, 5-week activity heatmap, and 7-day-gated finish date estimate.
- **Flashcard SRS Review (`/review`)**: Spaced-repetition flashcards powered by `ts-fsrs` (`request_retention: 0.9`) with Anki-style **Again / Hard / Good / Easy** ratings and live interval previews, whole-day unique kanji limit (default `20`), single end-of-session retries, instant persistence, `Undo last answer`, keyboard shortcuts (`Space`, `1`–`4`), and midnight/focus rollover states (**Nothing to review yet**, **Reviews available**, **Daily goal done**, **お疲れさま — All caught up for today**).
- **Kanji Library (`/library`)**: Cross-level search by kanji, English meaning, hiragana, katakana, or Hepburn romaji; filtering by level, status, or Study List; sorting by learning order, frequency, stroke count, or recently updated; batched rendering with scroll preservation; and multi-select bulk updates with **Undo**.
- **Kanji Detail & Stroke Practice (`/kanji/:id`)**: Animated KanjiVG stroke-order playback (cached in memory via TanStack Query and persisted in IndexedDB), readings, mnemonics, and vocabulary examples, plus a stepped **Practice** mode with **Guided Stroke Drag** and a 5-question quiz ending in **Draw Kanji (Stroke Recall)**.
- **Practice Quiz (`/quiz`)**: Non-destructive drills (**Mixed Daily Quiz**, **Kanji → Meaning**, **Meaning → Kanji**, **Word in Context**, and **Draw Kanji**) across your chosen deck pool with synthesized Web Audio feedback and one-tap Study List queueing for missed kanji.
- **Japanese Text Scanner (`/scanner`)**: Paste Japanese text to measure how many kanji you already know, add unfamiliar characters to your Study List, and preview live KanjiVG stroke animations for characters outside the starter deck.
- **Settings & Portable Backups (`/settings`)**: Adjust your study goal and daily target, switch between **Washi Light** and **Sumi Dark** themes, toggle quiz sound effects, export/import validated JSON backups, or reset local data.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7, Motion, Lucide Icons
- **Scheduling & Persistence**: `ts-fsrs` (FSRS spaced-repetition), Relaxed Clean Architecture (`domain`, `application`, `infrastructure`, `presentation`), Dexie IndexedDB v1 (`Kanji`, `Progress`, `Activity`, `StrokeCache`, `User`, `Settings`, `meta` as single source of truth; `localStorage` mirrors only the `theme` boot hint for flash-free dark mode), TanStack Query
- **Code Quality**: ESLint 9 (with presentation layer import boundary enforcement), TypeScript (`tsc --noEmit`)

## Getting Started

```bash
# Install dependencies
npm install

# Start the development server at http://localhost:3000
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on port `3000` |
| `npm run lint` | Run ESLint across the codebase |
| `npm run build` | Type-check (`tsc --noEmit`) and build production assets to `dist/` |
| `npm run start` | Preview the production build on port `3000` |

## Documentation

Detailed specifications and diagrams live in the [`docs/`](./docs) folder:

- [`docs/flows.md`](./docs/flows.md) — Visual Mermaid flowcharts for Review, Quiz, Onboarding, Home, Library, Study/Practice, Scanner, and Settings
- [`docs/user_manual.md`](./docs/user_manual.md) — Page-by-page usage guide
- [`docs/requirements.md`](./docs/requirements.md) — Functional specifications
- [`docs/design.md`](./docs/design.md) — Architecture, data flow, and ER diagram
- [`docs/technical.md`](./docs/technical.md) — Routing contract, SRS rules, stroke matching, and store persistence details
- [`docs/testing.md`](./docs/testing.md) — Test matrix and validation log
- [`docs/operations.md`](./docs/operations.md) — Stack, commands, and KanjiVG caching details
