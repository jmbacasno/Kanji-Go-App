# Kanji Go — Operations & Deployment

## 1. Stack & Dependencies
- **Build Tool**: Vite 8 + `@vitejs/plugin-react` + `@tailwindcss/vite`
- **Runtime Libraries**: React 19, `react-router-dom`, `zustand`, `@tanstack/react-query`, `dexie`, `lucide-react`, `motion`
- **Linting, Types & Tests**: ESLint 9 (`typescript-eslint`, `eslint-plugin-react-hooks`), TypeScript 5.9 (`strict: true`), Vitest 5 (`vitest run`)
- **External Data Source**: KanjiVG SVGs loaded on demand from `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/`, cached in-session via TanStack Query (`staleTime: Infinity`, `gcTime: 30m`) and persisted across reloads in IndexedDB (`strokeCache`), with bundled fallback strokes for offline starter-deck reliability.

## 2. Commands
- `npm run dev`: Starts Vite dev server at `http://0.0.0.0:3000`.
- `npm run lint`: Runs ESLint across all TypeScript/TSX sources.
- `npm test`: Runs Vitest unit tests (`homeStats.test.ts`, `libraryFilterSort.test.ts`, and `reviewScheduler.test.ts`).
- `npm run build`: Runs `tsc --noEmit` and outputs production static assets to `dist/`.
- `npm run start`: Serves production preview on port `3000`.
