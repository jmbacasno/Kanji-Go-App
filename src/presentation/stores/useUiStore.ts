import { create } from 'zustand';
import type {
  LibraryLevelFilter,
  LibrarySortOption,
  LibraryStatusFilter,
  LibraryStudyListFilter,
} from '@/domain/entities/kanji';

export interface LibraryViewState {
  query: string;
  level: LibraryLevelFilter;
  status: LibraryStatusFilter;
  studyList: LibraryStudyListFilter;
  radical: string | null;
  components: string[];
  sortBy: LibrarySortOption;
  renderedCount: number;
  scrollY: number;
  levelInitialized: boolean;
}

export const DEFAULT_LIBRARY_VIEW: LibraryViewState = {
  query: '',
  level: 'all',
  status: 'all',
  studyList: 'all',
  radical: null,
  components: [],
  sortBy: 'frequency',
  renderedCount: 60,
  scrollY: 0,
  levelInitialized: false,
};

interface UiStoreState {
  libraryView: LibraryViewState;
  setLibraryView: (partial: Partial<LibraryViewState>) => void;
  resetLibraryLevel: () => void;
  resetLibraryView: () => void;
}

export const useUiStore = create<UiStoreState>((set) => ({
  libraryView: DEFAULT_LIBRARY_VIEW,
  setLibraryView: (partial) =>
    set((state) => ({
      libraryView: { ...state.libraryView, ...partial },
    })),
  resetLibraryLevel: () =>
    set((state) => ({
      libraryView: { ...state.libraryView, levelInitialized: false },
    })),
  resetLibraryView: () =>
    set({
      libraryView: DEFAULT_LIBRARY_VIEW,
    }),
}));
