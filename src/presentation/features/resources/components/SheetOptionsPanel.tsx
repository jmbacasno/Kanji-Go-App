import { Input } from '@/presentation/components/ui/primitives';
import type {
  GridStyle,
  PaperSize,
  PracticeSheetOptions,
} from '@/presentation/features/resources/types';
import { cn } from '@/presentation/utils/cn';

interface SheetOptionsPanelProps {
  options: PracticeSheetOptions;
  onChange: <K extends keyof PracticeSheetOptions>(
    key: K,
    value: PracticeSheetOptions[K]
  ) => void;
}

function SegmentedOption<T extends string | number>({
  label,
  value,
  items,
  onSelect,
}: {
  label: string;
  value: T;
  items: { value: T; label: string }[];
  onSelect: (next: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="grid grid-flow-col auto-cols-fr gap-1 p-1 bg-muted rounded-lg">
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={String(item.value)}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(item.value)}
              className={cn(
                'px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                active
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onToggle(!checked)}
      className="w-full flex items-center justify-between gap-4 py-2.5 text-left cursor-pointer group"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground">{label}</div>
        <div className="text-xs text-muted-foreground leading-snug">
          {description}
        </div>
      </div>
      <span
        aria-hidden="true"
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-[#A92F25]' : 'bg-muted-foreground/30'
        )}
      >
        <span
          className={cn(
            'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform shadow-xs',
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          )}
        />
      </span>
    </button>
  );
}

export function SheetOptionsPanel({ options, onChange }: SheetOptionsPanelProps) {
  return (
    <div className="space-y-4">
      <h2 className="font-heading text-lg font-bold text-foreground">
        Sheet settings
      </h2>

      <div className="space-y-1.5">
        <label
          htmlFor="practice-sheet-title"
          className="text-xs font-medium text-muted-foreground"
        >
          Title
        </label>
        <Input
          id="practice-sheet-title"
          type="text"
          value={options.title}
          onChange={(e) => onChange('title', e.target.value)}
          placeholder="Kanji Practice Sheet"
          className="h-10"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SegmentedOption<PaperSize>
          label="Paper size"
          value={options.paperSize}
          items={[
            { value: 'a4', label: 'A4' },
            { value: 'letter', label: 'US Letter' },
          ]}
          onSelect={(v) => onChange('paperSize', v)}
        />

        <SegmentedOption<GridStyle>
          label="Guide lines"
          value={options.gridStyle}
          items={[
            { value: 'crosshair', label: 'Cross' },
            { value: 'dotted', label: 'Dotted' },
            { value: 'blank', label: 'Blank' },
          ]}
          onSelect={(v) => onChange('gridStyle', v)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SegmentedOption<1 | 2 | 3>
          label="Rows per kanji"
          value={options.rowsPerKanji}
          items={[
            { value: 1, label: '1' },
            { value: 2, label: '2' },
            { value: 3, label: '3' },
          ]}
          onSelect={(v) => onChange('rowsPerKanji', v)}
        />

        <SegmentedOption<8 | 10 | 12>
          label="Boxes per row"
          value={options.boxesPerRow}
          items={[
            { value: 8, label: '8' },
            { value: 10, label: '10' },
            { value: 12, label: '12' },
          ]}
          onSelect={(v) => onChange('boxesPerRow', v)}
        />

        <SegmentedOption<0 | 2 | 3 | 4>
          label="Trace guides"
          value={options.traceCount}
          items={[
            { value: 0, label: '0' },
            { value: 2, label: '2' },
            { value: 3, label: '3' },
            { value: 4, label: '4' },
          ]}
          onSelect={(v) => onChange('traceCount', v)}
        />
      </div>

      <div className="divide-y divide-border border-t border-border pt-1">
        <ToggleRow
          label="Stroke order strip"
          description="Step-by-step KanjiVG stroke diagrams above each row."
          checked={options.showStrokeOrder}
          onToggle={(v) => onChange('showStrokeOrder', v)}
        />
        <ToggleRow
          label="Readings & meaning"
          description="Include English meanings, On'yomi, Kun'yomi, and stroke count."
          checked={options.showReadings}
          onToggle={(v) => onChange('showReadings', v)}
        />
        <ToggleRow
          label="Example word"
          description="Show one vocabulary example beside the readings."
          checked={options.showExampleWord}
          onToggle={(v) => onChange('showExampleWord', v)}
        />
      </div>
    </div>
  );
}
