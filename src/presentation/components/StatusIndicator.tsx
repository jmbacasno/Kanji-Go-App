import type { ComponentType } from 'react';
import { BookOpen, CheckCircle2, CircleDashed } from 'lucide-react';
import type { MasteryStatus } from '@/domain/entities/progress';

interface StatusIndicatorProps {
  status: MasteryStatus;
  compact?: boolean;
}

const STATUS_META: Record<
  MasteryStatus,
  {
    label: string;
    colorClass: string;
    Icon: ComponentType<{ className?: string }>;
  }
> = {
  new: {
    label: 'New',
    colorClass: 'text-[#6E695F] dark:text-[#A39E93]',
    Icon: CircleDashed,
  },
  learning: {
    label: 'Learning',
    colorClass: 'text-[#2B4C7E] dark:text-[#6D94CE]',
    Icon: BookOpen,
  },
  mastered: {
    label: 'Mastered',
    colorClass: 'text-[#2E7D5B] dark:text-[#57B389]',
    Icon: CheckCircle2,
  },
};

export function StatusIndicator({ status, compact = false }: StatusIndicatorProps) {
  const { label, colorClass, Icon } = STATUS_META[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${colorClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {!compact && <span>{label}</span>}
    </span>
  );
}
