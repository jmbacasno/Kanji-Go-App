import { memo } from 'react';
import { Check } from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';
import { KanjiLink } from '@/presentation/components/KanjiLink';
import { Button } from '@/presentation/components/ui/primitives';

const STATUS_LABELS: Record<MasteryStatus, string> = {
  new: 'New',
  learning: 'Learning',
  mastered: 'Mastered',
};

const TILE_CLASSES_BY_STATUS: Record<MasteryStatus, string> = {
  mastered:
    'border border-[#4C6632] bg-[#4C6632] text-white hover:bg-[#3F5628]',
  learning:
    'border border-[#23406B]/30 dark:border-[#6D94CE]/40 bg-[#23406B]/[0.11] dark:bg-[#6D94CE]/[0.18] text-[#23406B] dark:text-[#A9C4EC] hover:bg-[#23406B]/[0.16] dark:hover:bg-[#6D94CE]/[0.24]',
  new: 'border border-border bg-card text-card-foreground hover:border-[#23406B]',
};

interface KanjiTileProps {
  kanji: KanjiEntry;
  status: MasteryStatus;
  tileHeight: number;
  multiSelectMode: boolean;
  isSelected: boolean;
  onToggleSelect: (character: string) => void;
  onLongPressStart: (
    character: string,
    clientX: number,
    clientY: number
  ) => void;
  onLongPressMove: (clientX: number, clientY: number) => void;
  onLongPressCancel: () => void;
  consumeSuppressedClick: () => boolean;
}

function KanjiTileInner({
  kanji,
  status,
  tileHeight,
  multiSelectMode,
  isSelected,
  onToggleSelect,
  onLongPressStart,
  onLongPressMove,
  onLongPressCancel,
  consumeSuppressedClick,
}: KanjiTileProps) {
  const statusLabel = STATUS_LABELS[status];

  const tileClass = `relative flex flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 sm:px-2 sm:py-2.5 select-none transition-colors ${
    TILE_CLASSES_BY_STATUS[status]
  } ${
    isSelected
      ? 'ring-2 ring-[#C83E3B] ring-offset-1 ring-offset-background'
      : ''
  }`;

  const tileStyle = { height: `${tileHeight}px` };

  const accessibleLabel = `${kanji.character}, ${
    kanji.meanings[0] ?? ''
  }, ${statusLabel}`;

  const tileBody = (
    <>
      {multiSelectMode && (
        <span
          aria-hidden="true"
          className={`absolute top-1.5 right-1.5 w-4 h-4 rounded flex items-center justify-center border ${
            isSelected
              ? 'border-[#C83E3B] bg-[#C83E3B] text-white'
              : status === 'mastered'
                ? 'border-white/70 bg-black/15'
                : 'border-border bg-background/85'
          }`}
        >
          {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
        </span>
      )}

      <span className="font-kanji text-3xl sm:text-4xl font-bold leading-none">
        {kanji.character}
      </span>

      <span
        className={`text-[10px] sm:text-xs leading-tight truncate max-w-full ${
          status === 'mastered' ? 'text-white/90' : 'text-muted-foreground'
        }`}
      >
        {kanji.meanings[0] ?? ''}
      </span>
    </>
  );

  if (multiSelectMode) {
    return (
      <Button
        variant="outline"
        aria-label={accessibleLabel}
        aria-pressed={isSelected}
        onPress={() => {
          if (consumeSuppressedClick()) return;
          onToggleSelect(kanji.character);
        }}
        style={tileStyle}
        className={tileClass}
      >
        {tileBody}
      </Button>
    );
  }

  return (
    <KanjiLink
      character={kanji.character}
      aria-label={accessibleLabel}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        onLongPressStart(kanji.character, e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        onLongPressMove(e.clientX, e.clientY);
      }}
      onPointerUp={onLongPressCancel}
      onPointerCancel={onLongPressCancel}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
      onClick={(e) => {
        if (consumeSuppressedClick()) {
          e.preventDefault();
        }
      }}
      style={tileStyle}
      className={tileClass}
    >
      {tileBody}
    </KanjiLink>
  );
}

export const KanjiTile = memo(KanjiTileInner);
