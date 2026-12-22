# Kanji Go — Operations & Deployment

## 1. Stack & Dependencies
- **Build Tool**: Vite 8 + `@vitejs/plugin-react` + `@tailwindcss/vite`
- **Runtime Libraries**: React 19, `react-router-dom`, `@tanstack/react-query`, `dexie`, `ts-fsrs`, `lucide-react`, `motion`
- **Linting & Type-Checking**: ESLint 9 (`typescript-eslint`, `eslint-plugin-react-hooks`, Relaxed Clean Architecture import restrictions), TypeScript 5.9 (`strict: true`)
- **External Data & Fonts**: Kanji, vocabulary, radical, and component datasets (`/data/kanji.json` joined with `/data/words.json`, `/data/radicals.json`, `/data/components.json`, and KRADFILE `/data/kanjiComponents.json`, CC BY-SA 3.0) are seeded into IndexedDB on startup (`seedDatabase` -> `IndexedDbKanjiRepository` / `IndexedDbRadicalRepository` / `IndexedDbComponentRepository`); KanjiVG SVGs (CC BY-SA 3.0) are loaded on demand via `KanjiVgCdnClient` (`https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/`), cached in-session via TanStack Query (`staleTime: Infinity`, `gcTime: 30m`), and persisted in IndexedDB (`DexieClient.strokeCache`); Google Fonts (`Shippori Mincho`, `Zen Kaku Gothic New`, `IBM Plex Mono`, SIL OFL 1.1). Full attributions are surfaced in-app at `/credits`.

## 2. Commands
- `npm run dev`: Starts Vite dev server at `http://0.0.0.0:3000`.
- `npm run lint`: Runs ESLint (including `src/presentation` domain/infrastructure import boundary checks) across all TypeScript/TSX sources.
- `npm run build`: Runs `tsc --noEmit` and outputs production static assets to `dist/`.
- `npm run start`: Serves production preview on port `3000`.
