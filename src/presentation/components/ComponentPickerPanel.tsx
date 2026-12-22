import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type {
  ComponentEntry,
  LibraryComponentOption,
} from '@/domain/entities/kanji';

interface ComponentPickerPanelProps {
  options: readonly LibraryComponentOption[];
  selectedComponents: readonly string[];
  matchCount?: number;
  onToggle: (component: string) => void;
  onClear: () => void;
  compact?: boolean;
}

interface ComponentStrokeGroup {
  strokes: number;
  items: LibraryComponentOption[];
}

export function getComponentPosition(
  option: Pick<ComponentEntry, 'radicalNumber'>
): 'L' | 'R' | undefined {
  if (option.radicalNumber === 170) return 'L';
  if (option.radicalNumber === 163) return 'R';
  return undefined;
}

function matchesComponentQuery(
  option: LibraryComponentOption,
  rawQuery: string
): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  if (option.display.includes(trimmed) || option.component.includes(trimmed)) {
    return true;
  }

  const lower = trimmed.toLowerCase();
  if (option.meanings.some((m) => m.toLowerCase().includes(lower))) {
    return true;
  }

  const position = getComponentPosition(option);
  if (position && position.toLowerCase() === lower) {
    return true;
  }

  if (/^\d+$/.test(trimmed)) {
    return option.strokes === Number(trimmed);
  }

  return false;
}

export function formatComponentChipLabel(
  option: Pick<ComponentEntry, 'display' | 'radicalNumber'>
): string {
  const position = getComponentPosition(option);
  return position ? `${option.display} (${position})` : option.display;
}

export function ComponentPickerPanel({
  options,
  selectedComponents,
  matchCount,
  onToggle,
  onClear,
  compact = false,
}: ComponentPickerPanelProps) {
  const [filterText, setFilterText] = useState('');

  const selectedSet = useMemo(
    () => new Set(selectedComponents),
    [selectedComponents]
  );

  const selectedOptions = useMemo(() => {
    const byKey = new Map(options.map((opt) => [opt.component, opt]));
    return selectedComponents.map((key) => {
      const found = byKey.get(key);
      return (
        found ?? {
          component: key,
          componentNumber: 0,
          display: key,
          radicalNumber: null,
          strokes: 0,
          meanings: [],
          count: 0,
        }
      );
    });
  }, [options, selectedComponents]);

  const groups = useMemo<ComponentStrokeGroup[]>(() => {
    const filtered = options.filter((opt) =>
      matchesComponentQuery(opt, filterText)
    );
    const byStroke = new Map<number, LibraryComponentOption[]>();
    for (const opt of filtered) {
      const bucket = byStroke.get(opt.strokes);
      if (bucket) bucket.push(opt);
      else byStroke.set(opt.strokes, [opt]);
    }
    return Array.from(byStroke.entries())
      .sort(([a], [b]) => a - b)
      .map(([strokes, items]) => ({ strokes, items }));
  }, [options, filterText]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search
          className="w-3.5 h-3.5 text-[#5E5A52] dark:text-[#A39E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filter by part, meaning, or strokes..."
          aria-label="Filter components by symbol, meaning, or stroke count"
          className="w-full h-9 pl-8 pr-8 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs placeholder:text-[#8C867B] focus:outline-none focus:border-[#23406B]"
        />
        {filterText && (
          <button
            type="button"
            onClick={() => setFilterText('')}
            aria-label="Clear component filter text"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5E5A52] hover:text-[#1C1B19] dark:hover:text-[#F3EFE6] p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {selectedOptions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#C83E3B]/35 bg-[#C83E3B]/8 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {selectedOptions.map((opt) => (
              <button
                key={opt.component}
                type="button"
                onClick={() => onToggle(opt.component)}
                aria-label={`Remove component ${formatComponentChipLabel(opt)}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C83E3B] text-white font-display text-xs font-bold hover:bg-[#AE322F] transition-colors"
              >
                <span>{formatComponentChipLabel(opt)}</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            ))}
            {typeof matchCount === 'number' && (
              <span className="font-mono text-[11px] tabular-nums text-[#5E5A52] dark:text-[#A39E93] ml-1">
                {matchCount} {matchCount === 1 ? 'kanji' : 'kanji'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClear}
            className="shrink-0 font-semibold text-[#C83E3B] dark:text-[#F06B68] hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="py-6 text-center text-xs text-[#5E5A52] dark:text-[#A39E93]">
          No components match &ldquo;{filterText.trim()}&rdquo;.
        </div>
      ) : (
        <div
          className={
            compact
              ? 'max-h-[340px] overflow-y-auto pr-1 space-y-3'
              : 'space-y-4'
          }
        >
          {groups.map((group) => (
            <div key={group.strokes} className="space-y-1.5">
              <div className="sticky top-0 z-10 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#5E5A52] dark:text-[#A39E93] bg-[#FAF8F4]/95 dark:bg-[#1A1815]/95 backdrop-blur-xs">
                {group.strokes} {group.strokes === 1 ? 'stroke' : 'strokes'}
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                {group.items.map((opt) => {
                  const isSelected = selectedSet.has(opt.component);
                  const isDisabled = !isSelected && opt.count === 0;
                  const meaningHint =
                    opt.meanings.length > 0
                      ? ` — ${opt.meanings.join(', ')}`
                      : '';
                  const position = getComponentPosition(opt);
                  const posHint =
                    position === 'L'
                      ? ' (left)'
                      : position === 'R'
                        ? ' (right)'
                        : '';
                  const titleText = `${opt.display}${posHint}${meaningHint} (${opt.count} kanji)`;

                  return (
                    <button
                      key={opt.component}
                      type="button"
                      disabled={isDisabled}
                      aria-pressed={isSelected}
                      aria-label={titleText}
                      title={titleText}
                      onClick={() => onToggle(opt.component)}
                      className={`min-h-[52px] px-1 py-1.5 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                        isSelected
                          ? 'border-[#C83E3B] bg-[#C83E3B] text-white'
                          : isDisabled
                            ? 'border-[#E5E1D8] dark:border-[#24221E] bg-[#F4F1EA] dark:bg-[#171614] text-[#9A9488] dark:text-[#524F48] opacity-40 cursor-not-allowed'
                            : 'border-[#DDD6C6] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-[#1C1B19] dark:text-[#F3EFE6] hover:border-[#23406B]'
                      }`}
                    >
                      <span className="font-display text-lg font-bold leading-none">
                        {opt.display}
                      </span>
                      <span
                        className={`font-mono text-[9px] tabular-nums leading-none ${
                          isSelected
                            ? 'text-white/90'
                            : 'text-[#7A746A] dark:text-[#8E887D]'
                        }`}
                      >
                        {position ? `${position}·${opt.count}` : opt.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
