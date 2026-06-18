import { cn } from '@/lib/utils';
import type { Project } from '@/types';

interface RiskBadgeProps {
  risk: Project['risk_level'];
  size?: 'sm' | 'default';
}

const RISK_CONFIG: Record<Project['risk_level'], { label: string; className: string }> = {
  none:     { label: 'On Track', className: 'bg-emerald-600/20 text-emerald-400 border-emerald-600/30' },
  at_risk:  { label: 'At Risk',  className: 'bg-amber-600/20 text-amber-400 border-amber-600/30' },
  stalled:  { label: 'Stalled',  className: 'bg-yellow-600/20 text-yellow-400 border-yellow-600/30' },
  overdue:  { label: 'Overdue',  className: 'bg-red-700/20 text-red-400 border-red-700/30' },
};

export function RiskBadge({ risk, size = 'default' }: RiskBadgeProps) {
  const config = RISK_CONFIG[risk] ?? RISK_CONFIG.none;

  return (
    <span
      className={cn(
        'inline-flex items-center rounded border font-medium',
        size === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-0.5',
        config.className
      )}
    >
      {config.label}
    </span>
  );
}
