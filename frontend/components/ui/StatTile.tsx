import { cn } from '@/lib/utils';

interface StatTileProps {
  label: string;
  value: string | number;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}

const toneText: Record<NonNullable<StatTileProps['tone']>, string> = {
  default: 'text-fg',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

export function StatTile({ label, value, tone = 'default' }: StatTileProps) {
  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <p className="text-xs font-medium text-muted-fg">{label}</p>
      <p className={cn('mt-1 font-heading text-2xl font-semibold tabular-nums', toneText[tone])}>
        {value}
      </p>
    </div>
  );
}
