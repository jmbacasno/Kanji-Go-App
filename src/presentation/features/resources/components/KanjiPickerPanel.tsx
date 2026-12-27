import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { KanjiEntry, JlptLevel } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import { Button, Input } from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';

type PickerFilter = 'all' | 'study-list' | JlptLevel;

const FILTER_OPTIONS: { value: PickerFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'study-list', label: 'Study List' },
  { value: 'N5', label: 'N5' },
  { value: 'N4', label: 'N4' },
  { value: 'N3', label: 'N3' },
  { value: 'N2', label: 'N2' },
  { value: 'N1', label: 'N1' },
];

const INITIAL_VISIBLE_COUNT = 72;
const LOAD_MORE_STEP = 72;

interface KanjiPickerPanelProps {
  kanjiList: KanjiEntry[];
  progress: Record<string, KanjiProgressRecord>;
  selectedChars: string[];
  onToggleChar: (character: string) => void;
  onAddChars: (characters: string[]) => void;
  onRemoveChar: (character: string) => void;
  onMoveChar: (index: number, direction: -1 | 1) => void;
  onClearAll: () => void;
}

export function KanjiPickerPanel({
  kanjiList,
  progress,
  selectedChars,
  onToggleChar,
  onAddChars,
  onRemoveChar,
  onMoveChar,
  onClearAll,
}: KanjiPickerPanelProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PickerFilter>('N5');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);

  const selectedSet = useMemo(() => new Set(selectedChars), [selectedChars]);

  const kanjiByChar = useMemo(() => {
    const map = new Map<string, KanjiEntry>();
    for (const k of kanjiList) map.set(k.character, k);
    return map;
  }, [kanjiList]);

  const studyListChars = useMemo(
    () =>
      kanjiList
        .filter((k) => progress[k.character]?.inStudyList)
        .map((k) => k.character),
    [kanjiList, progress]
  );

  // Detect if user pasted or typed multiple kanji characters matching our dataset
  const pastedKanjiMatches = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed.length < 1) return [];
    const seen = new Set<string>();
    const matches: string[] = [];
    for (const ch of Array.from(trimmed)) {
      if (kanjiByChar.has(ch) && !seen.has(ch)) {
        seen.add(ch);
        matches.push(ch);
      }
    }
    return matches;
  }, [query, kanjiByChar]);

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();

    return kanjiList.filter((entry) => {
      if (filter === 'study-list') {
        if (!progress[entry.character]?.inStudyList) return false;
      } else if (filter !== 'all') {
        if (entry.level !== filter) return false;
      }

      if (!q) return true;
      if (q.includes(entry.character)) return true;
      if (entry.meanings.some((m) => m.toLowerCase().includes(q))) return true;
      if (entry.onyomi.some((r) => r.toLowerCase().includes(q))) return true;
      if (entry.kunyomi.some((r) => r.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [kanjiList, progress, filter, query]);

  const visibleList = filteredList.slice(0, visibleCount);
  const hasMore = filteredList.length > visibleCount;

  const handleFilterChange = (next: PickerFilter) => {
    setFilter(next);
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  };

  const handleAddPastedMatches = () => {
    if (pastedKanjiMatches.length === 0) return;
    onAddChars(pastedKanjiMatches);
    setQuery('');
  };

  const selectedEntries = useMemo(
    () =>
      selectedChars
        .map((ch) => kanjiByChar.get(ch))
        .filter((k): k is KanjiEntry => Boolean(k)),
    [selectedChars, kanjiByChar]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-foreground">
            Choose kanji
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Search by meaning, reading, or paste kanji characters directly.
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-muted-foreground shrink-0">
          {selectedChars.length} selected
        </span>
      </div>

      {/* Selected tray */}
      {selectedEntries.length > 0 && (
        <div className="space-y-2 pb-3 border-b border-border">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Sheet order
            </span>
            <Button
              variant="link"
              size="sm"
              onPress={onClearAll}
              className="h-auto p-0 text-xs text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear all</span>
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {selectedEntries.map((entry, idx) => (
              <div
                key={`sel-${entry.character}`}
                className="group inline-flex items-center rounded-lg border border-[#23406B]/30 dark:border-[#6D94CE]/40 bg-[#23406B]/[0.08] dark:bg-[#6D94CE]/[0.16] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => onMoveChar(idx, -1)}
                  disabled={idx === 0}
                  aria-label={`Move ${entry.character} earlier`}
                  className="px-1 py-1.5 text-muted-foreground hover:text-foreground disabled:opacity-25 transition-colors cursor-pointer disabled:cursor-default"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <span className="font-kanji text-base font-bold text-foreground px-1 leading-none">
                  {entry.character}
                </span>
                <button
                  type="button"
                  onClick={() => onMoveChar(idx, 1)}
                  disabled={idx === selectedEntries.length - 1}
                  aria-label={`Move ${entry.character} later`}
                  className="px-1 py-1.5 text-muted-foreground hover:text-foreground disabled:opacity-25 transition-colors cursor-pointer disabled:cursor-default"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveChar(entry.character)}
                  aria-label={`Remove ${entry.character}`}
                  className="pr-1.5 pl-0.5 py-1.5 text-muted-foreground hover:text-[#A92F25] dark:hover:text-[#F06B68] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search + quick actions */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <Input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(INITIAL_VISIBLE_COUNT);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && pastedKanjiMatches.length > 0) {
                e.preventDefault();
                handleAddPastedMatches();
              }
            }}
            placeholder="Search meaning, reading, or paste 日本語..."
            aria-label="Search or paste kanji"
            className="pl-9 pr-9 h-10"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setVisibleCount(INITIAL_VISIBLE_COUNT);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {pastedKanjiMatches.length > 1 && (
          <Button
            variant="outline"
            size="sm"
            onPress={handleAddPastedMatches}
            className="w-full h-9 justify-center text-xs font-medium text-[#23406B] dark:text-[#6D94CE] border-[#23406B]/30 dark:border-[#6D94CE]/40"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Add all {pastedKanjiMatches.length} matched kanji (
              {pastedKanjiMatches.slice(0, 6).join('')}
              {pastedKanjiMatches.length > 6 ? '…' : ''})
            </span>
          </Button>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Filter kanji"
            className="flex flex-wrap items-center gap-1 p-1 bg-muted rounded-lg"
          >
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={filter === opt.value}
                onClick={() => handleFilterChange(opt.value)}
                className={cn(
                  'px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  filter === opt.value
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {studyListChars.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onPress={() => onAddChars(studyListChars)}
              className="h-8 px-2.5 text-xs font-medium text-[#23406B] dark:text-[#6D94CE]"
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add study list ({studyListChars.length})</span>
            </Button>
          )}
        </div>
      </div>

      {/* Picker Grid */}
      {filteredList.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
          {filter === 'study-list'
            ? 'Your study list is empty. Add kanji from the library or switch to another filter.'
            : 'No kanji matched your search.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-[296px] overflow-y-auto pr-1">
            {visibleList.map((entry) => {
              const isSelected = selectedSet.has(entry.character);
              return (
                <button
                  key={entry.character}
                  type="button"
                  onClick={() => onToggleChar(entry.character)}
                  aria-pressed={isSelected}
                  aria-label={`${entry.character}, ${entry.meanings[0] ?? ''}`}
                  className={cn(
                    'relative flex flex-col items-center justify-center rounded-lg border px-1 py-2 transition-colors cursor-pointer min-h-[60px]',
                    isSelected
                      ? 'border-[#23406B] bg-[#23406B] text-white dark:border-[#6D94CE] dark:bg-[#23406B]'
                      : 'border-border bg-background text-foreground hover:border-[#23406B]/60 hover:bg-muted/50'
                  )}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1 right-1 text-white"
                    >
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                  <span className="font-kanji text-2xl font-bold leading-none">
                    {entry.character}
                  </span>
                  <span
                    className={cn(
                      'text-[10px] mt-1 truncate max-w-full leading-tight',
                      isSelected ? 'text-white/85' : 'text-muted-foreground'
                    )}
                  >
                    {entry.meanings[0] ?? ''}
                  </span>
                </button>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
              <span className="font-mono tabular-nums">
                Showing {visibleList.length} of {filteredList.length}
              </span>
              <Button
                variant="outline"
                size="sm"
                onPress={() => setVisibleCount((c) => c + LOAD_MORE_STEP)}
                className="h-8 px-3 text-xs font-medium"
              >
                Show more
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
