import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/presentation/components/ui/primitives';

function getExtraReviewPresetOptions(
  dailyLimit: number,
  waitingCount: number
): number[] {
  if (waitingCount <= 0) return [];
  const baseLimit = Math.max(1, Math.floor(dailyLimit || 20));
  const candidates = [baseLimit, baseLimit * 2, 10, 20].filter(
    (value) => value > 0 && value < waitingCount
  );
  const uniqueSmaller = Array.from(new Set(candidates))
    .sort((a, b) => a - b)
    .slice(0, 3);
  return [...uniqueSmaller, waitingCount];
}

interface ExtraReviewLimitPickerProps {
  dailyLimit: number;
  waitingCount: number;
  isBusy?: boolean;
  compact?: boolean;
  onConfirm: (amount: number) => void;
  onCancel?: () => void;
}

export function ExtraReviewLimitPicker({
  dailyLimit,
  waitingCount,
  isBusy = false,
  compact = false,
  onConfirm,
  onCancel,
}: ExtraReviewLimitPickerProps) {
  const defaultAmount = Math.min(dailyLimit, Math.max(1, waitingCount));
  const [rawAmount, setRawAmount] = useState<string>(() => String(defaultAmount));

  const presets = useMemo(
    () => getExtraReviewPresetOptions(dailyLimit, waitingCount),
    [dailyLimit, waitingCount]
  );

  const parsedAmount = Number.parseInt(rawAmount, 10);
  const isValidAmount =
    Number.isFinite(parsedAmount) && parsedAmount >= 1 && parsedAmount <= 200;
  const readyNowCount = isValidAmount ? Math.min(parsedAmount, waitingCount) : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValidAmount || isBusy) return;
    onConfirm(parsedAmount);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-xl border border-border bg-muted/50 ${
        compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          Increase today&apos;s review limit
        </span>
        <span className="text-[11px] text-muted-foreground">
          Resets to {dailyLimit}/day tomorrow
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {presets.map((preset) => {
          const isAllOption = preset === waitingCount && presets.length > 1;
          const active = isValidAmount && parsedAmount === preset;
          return (
            <Button
              key={preset}
              type="button"
              size="sm"
              variant={active ? 'default' : 'outline'}
              isDisabled={isBusy}
              onPress={() => setRawAmount(String(preset))}
              aria-pressed={active}
              className="min-h-[40px] font-mono text-xs tabular-nums"
            >
              {isAllOption ? `All (${preset})` : `+${preset}`}
            </Button>
          );
        })}

        <InputGroup className="w-24 h-10 bg-background">
          <InputGroupAddon align="inline-start">
            <InputGroupText className="font-mono text-xs">+</InputGroupText>
          </InputGroupAddon>
          <InputGroupInput
            type="number"
            min={1}
            max={200}
            inputMode="numeric"
            aria-label="Extra reviews for today"
            value={rawAmount}
            disabled={isBusy}
            onChange={(e) => setRawAmount(e.target.value)}
            className="font-mono text-sm tabular-nums"
          />
        </InputGroup>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          type="submit"
          size="lg"
          isDisabled={!isValidAmount || isBusy}
          className="flex-1 min-h-[44px]"
        >
          <span>
            {isValidAmount
              ? `Add +${parsedAmount} & review (${readyNowCount} ready)`
              : 'Enter extra amount'}
          </span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>

        {onCancel && (
          <Button
            type="button"
            variant="outline"
            isDisabled={isBusy}
            onPress={onCancel}
            className="min-h-[44px]"
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
