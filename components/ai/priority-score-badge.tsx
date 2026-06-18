import { cn } from '@/lib/utils';

interface PriorityScoreBadgeProps {
  score?: number | null;
  reasoning?: string | null;
  size?: 'sm' | 'default';
}

export function PriorityScoreBadge({ score, reasoning, size = 'default' }: PriorityScoreBadgeProps) {
  if (score === null || score === undefined) {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded font-mono text-muted-foreground bg-muted/50',
          size === 'sm' ? 'text-[10px] px-1.5 py-0.5 min-w-[28px]' : 'text-xs px-2 py-0.5 min-w-[36px]'
        )}
        title="Score not yet computed"
      >
        —
      </span>
    );
  }

  const colorClass =
    score >= 71 ? 'bg-emerald-600/20 text-emerald-400 border-emerald-600/30' :
    score >= 41 ? 'bg-amber-600/20 text-amber-400 border-amber-600/30' :
                  'bg-red-700/20 text-red-400 border-red-700/30';

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded border font-mono font-medium',
        size === 'sm' ? 'text-[10px] px-1.5 py-0.5 min-w-[28px]' : 'text-xs px-2 py-0.5 min-w-[36px]',
        colorClass
      )}
      title={reasoning ?? `Priority score: ${score}`}
    >
      {score}
    </span>
  );
}
