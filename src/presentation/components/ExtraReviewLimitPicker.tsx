import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';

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
      className={`rounded-xl border border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311] ${
        compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-[#1F1D1B] dark:text-[#F3EFE6]">
          Increase today&apos;s review limit
        </span>
        <span className="text-[11px] text-[#5E5A52] dark:text-[#A39E93]">
          Resets to {dailyLimit}/day tomorrow
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {presets.map((preset) => {
          const isAllOption = preset === waitingCount && presets.length > 1;
          const active = isValidAmount && parsedAmount === preset;
          return (
            <button
              key={preset}
              type="button"
              disabled={isBusy}
              onClick={() => setRawAmount(String(preset))}
              aria-pressed={active}
              className={`min-h-[40px] px-3 rounded-[6px] border font-mono text-xs font-semibold tabular-nums transition-colors ${
                active
                  ? 'border-[#1F1D1B] bg-[#1F1D1B] text-white dark:border-[#F3EFE6] dark:bg-[#F3EFE6] dark:text-[#1F1D1B]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-[#1F1D1B] dark:text-[#F3EFE6] hover:bg-[#F3EFE6] dark:hover:bg-[#22201D]'
              }`}
            >
              {isAllOption ? `All (${preset})` : `+${preset}`}
            </button>
          );
        })}

        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="font-mono text-xs text-[#5E5A52] dark:text-[#A39E93]"
          >
            +
          </span>
          <input
            type="number"
            min={1}
            max={200}
            inputMode="numeric"
            aria-label="Extra reviews for today"
            value={rawAmount}
            disabled={isBusy}
            onChange={(e) => setRawAmount(e.target.value)}
            className="w-20 min-h-[40px] px-2.5 rounded-[6px] border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] font-mono text-sm tabular-nums text-[#1F1D1B] dark:text-[#F3EFE6]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="submit"
          disabled={!isValidAmount || isBusy}
          className="flex-1 min-h-[44px] px-4 rounded-[6px] bg-[#A92F25] hover:bg-[#8E261E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
        >
          <span>
            {isValidAmount
              ? `Add +${parsedAmount} & review (${readyNowCount} ready)`
              : 'Enter extra amount'}
          </span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>

        {onCancel && (
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="min-h-[44px] px-3.5 rounded-[6px] border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium text-[#5E5A52] dark:text-[#A39E93] hover:text-[#1F1D1B] dark:hover:text-[#F3EFE6] transition-colors"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
