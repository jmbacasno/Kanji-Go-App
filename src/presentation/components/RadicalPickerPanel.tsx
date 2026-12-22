import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { LibraryRadicalOption } from '@/domain/entities/kanji';

interface RadicalPickerPanelProps {
  options: readonly LibraryRadicalOption[];
  selectedRadical: string | null;
  onSelect: (radical: string | null) => void;
  compact?: boolean;
}

interface RadicalStrokeGroup {
  strokes: number;
  items: LibraryRadicalOption[];
}

function matchesRadicalQuery(
  option: LibraryRadicalOption,
  rawQuery: string
): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  if (option.radical.includes(trimmed)) return true;
  if (option.variants.some((v) => v.includes(trimmed))) return true;

  const lower = trimmed.toLowerCase();
  if (option.meanings.some((m) => m.toLowerCase().includes(lower))) {
    return true;
  }

  if (/^\d+$/.test(trimmed)) {
    return option.strokes === Number(trimmed);
  }

  return false;
}

export function formatRadicalDisplayLabel(
  option: Pick<LibraryRadicalOption, 'radical' | 'variants'>
): string {
  if (option.variants.length === 0) return option.radical;
  return `${option.radical} (${option.variants.join(' ')})`;
}

export function RadicalPickerPanel({
  options,
  selectedRadical,
  onSelect,
  compact = false,
}: RadicalPickerPanelProps) {
  const [filterText, setFilterText] = useState('');

  const selectedOption = useMemo(
    () =>
      selectedRadical
        ? options.find((opt) => opt.radical === selectedRadical) ?? null
        : null,
    [options, selectedRadical]
  );

  const groups = useMemo<RadicalStrokeGroup[]>(() => {
    const filtered = options.filter((opt) =>
      matchesRadicalQuery(opt, filterText)
    );
    const byStroke = new Map<number, LibraryRadicalOption[]>();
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
          placeholder="Filter by symbol, meaning, or strokes..."
          aria-label="Filter radicals by symbol, meaning, or stroke count"
          className="w-full h-9 pl-8 pr-8 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs placeholder:text-[#8C867B] focus:outline-none focus:border-[#23406B]"
        />
        {filterText && (
          <button
            type="button"
            onClick={() => setFilterText('')}
            aria-label="Clear radical filter text"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5E5A52] hover:text-[#1C1B19] dark:hover:text-[#F3EFE6] p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {selectedOption && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#C83E3B]/35 bg-[#C83E3B]/8 text-xs">
          <div className="min-w-0 truncate text-[#1C1B19] dark:text-[#F3EFE6]">
            <span className="font-display text-sm font-bold mr-1.5">
              {selectedOption.radical}
            </span>
            {selectedOption.variants.length > 0 && (
              <span className="text-[#5E5A52] dark:text-[#A39E93] mr-1.5">
                ({selectedOption.variants.join(' ')})
              </span>
            )}
            <span className="text-[#5E5A52] dark:text-[#A39E93]">
              {selectedOption.meanings.slice(0, 2).join(', ')} ·{' '}
              <span className="font-mono tabular-nums">
                {selectedOption.count}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="shrink-0 font-semibold text-[#C83E3B] dark:text-[#F06B68] hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="py-6 text-center text-xs text-[#5E5A52] dark:text-[#A39E93]">
          No radicals match &ldquo;{filterText.trim()}&rdquo;.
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
                  const isSelected = selectedRadical === opt.radical;
                  const titleText = `${formatRadicalDisplayLabel(opt)} — ${opt.meanings.join(', ')} (${opt.count} kanji)`;
                  return (
                    <button
                      key={opt.radical}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={titleText}
                      title={titleText}
                      onClick={() =>
                        onSelect(isSelected ? null : opt.radical)
                      }
                      className={`min-h-[54px] px-1 py-1.5 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                        isSelected
                          ? 'border-[#C83E3B] bg-[#C83E3B] text-white'
                          : 'border-[#DDD6C6] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-[#1C1B19] dark:text-[#F3EFE6] hover:border-[#23406B]'
                      }`}
                    >
                      <span className="font-display text-lg font-bold leading-none">
                        {opt.radical}
                      </span>
                      {opt.variants.length > 0 ? (
                        <span
                          className={`text-[10px] leading-none truncate max-w-full ${
                            isSelected
                              ? 'text-white/90'
                              : 'text-[#5E5A52] dark:text-[#A39E93]'
                          }`}
                        >
                          {opt.variants[0]}
                        </span>
                      ) : (
                        <span
                          className={`font-mono text-[9px] tabular-nums leading-none ${
                            isSelected
                              ? 'text-white/85'
                              : 'text-[#7A746A] dark:text-[#8E887D]'
                          }`}
                        >
                          {opt.count}
                        </span>
                      )}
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
