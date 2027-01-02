import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type {
  ComponentEntry,
  LibraryComponentOption,
} from '@/domain/entities/kanji';
import {
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  ScrollArea,
} from '@/presentation/components/ui/primitives';

import { getComponentPosition } from '@/presentation/utils/componentFormatters';
import { groupBy, indexBy } from '@/shared/utils/collections';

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
    return option.strokeCount === Number(trimmed);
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
    const byKey = indexBy(options, (opt) => opt.component);
    return selectedComponents.map((key) => {
      const found = byKey.get(key);
      return (
        found ?? {
          component: key,
          componentNumber: 0,
          display: key,
          radicalNumber: null,
          strokeCount: 0,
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
    const byStroke = groupBy(filtered, (opt) => opt.strokeCount);
    return Array.from(byStroke.entries())
      .sort(([a], [b]) => a - b)
      .map(([strokes, items]) => ({ strokes, items }));
  }, [options, filterText]);

  return (
    <div className="space-y-3">
      <InputGroup className="bg-surface-low">
        <InputGroupAddon align="inline-start">
          <Search className="size-3.5" aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filter by part, meaning, or strokes..."
          aria-label="Filter components by symbol, meaning, or stroke count"
          className="text-sm"
        />
        {filterText && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              onPress={() => setFilterText('')}
              aria-label="Clear component filter text"
            >
              <X className="size-3.5" />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>

      {selectedOptions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-outline-subtle bg-surface-high/60 text-sm">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {selectedOptions.map((opt) => (
              <Button
                key={opt.component}
                type="button"
                size="sm"
                onPress={() => onToggle(opt.component)}
                aria-label={`Remove component ${formatComponentChipLabel(opt)}`}
                className="h-6 px-2 gap-1 font-display text-sm font-bold"
              >
                <span>{formatComponentChipLabel(opt)}</span>
                <X className="size-3" aria-hidden="true" />
              </Button>
            ))}
            {typeof matchCount === 'number' && (
              <span className="font-mono text-xs tabular-nums text-on-surface-subtle ml-1">
                {matchCount} kanji
              </span>
            )}
          </div>
          <Button
            type="button"
            variant="link"
            size="sm"
            onPress={onClear}
            className="h-auto p-0 text-sm font-semibold text-danger"
          >
            Clear
          </Button>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="py-6 text-center text-sm text-on-surface-subtle">
          No components match &ldquo;{filterText.trim()}&rdquo;.
        </div>
      ) : (() => {
        const groupNodes = groups.map((group) => (
          <div key={group.strokes} className="space-y-1.5">
            <div className="sticky top-0 z-10 py-0.5 text-xs font-semibold tracking-wide text-on-surface-subtle bg-surface/95 backdrop-blur-xs">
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
                  <Button
                    key={opt.component}
                    type="button"
                    variant={isSelected ? 'default' : 'outline'}
                    isDisabled={isDisabled}
                    aria-pressed={isSelected}
                    aria-label={titleText}
                    onPress={() => onToggle(opt.component)}
                    className="h-auto min-h-[56px] px-1 py-1.5 flex flex-col items-center justify-center gap-1"
                  >
                    <span className="font-kanji text-lg font-bold leading-none">
                      {opt.display}
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums leading-none ${
                        isSelected
                          ? 'text-on-primary/80'
                          : 'text-on-surface-subtle'
                      }`}
                    >
                      {position ? `${position}·${opt.count}` : opt.count}
                    </span>
                  </Button>
                );
              })}
            </div>
          </div>
        ));

        if (compact) {
          return (
            <ScrollArea className="max-h-[340px] overflow-y-auto overflow-x-hidden pr-2 space-y-3">
              {groupNodes}
            </ScrollArea>
          );
        }

        return <div className="space-y-4">{groupNodes}</div>;
      })()}
    </div>
  );
}
