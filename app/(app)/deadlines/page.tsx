'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, FolderOpen, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DeadlineItem } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

async function fetchDeadlines() {
  const res = await fetch('/api/deadlines');
  if (!res.ok) throw new Error('Failed to fetch deadlines');
  return (await res.json()).data as DeadlineItem[];
}

function getDayLabel(daysUntil: number, overdue: boolean): string {
  if (overdue) return `${Math.abs(daysUntil)} day${Math.abs(daysUntil) !== 1 ? 's' : ''} overdue`;
  if (daysUntil === 0) return 'Today';
  if (daysUntil === 1) return 'Tomorrow';
  return `in ${daysUntil} days`;
}

function getBucket(item: DeadlineItem): string {
  if (item.overdue) return 'Overdue';
  if (item.days_until === 0) return 'Today';
  if (item.days_until <= 7) return 'This Week';
  if (item.days_until <= 14) return 'Next Week';
  return 'Later';
}

export default function DeadlinesPage() {
  const { data: deadlines, isLoading } = useQuery({
    queryKey: ['deadlines'],
    queryFn: fetchDeadlines,
  });

  const groups: Record<string, DeadlineItem[]> = {};
  const ORDER = ['Overdue', 'Today', 'This Week', 'Next Week', 'Later'];

  for (const item of deadlines ?? []) {
    const bucket = getBucket(item);
    if (!groups[bucket]) groups[bucket] = [];
    groups[bucket].push(item);
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <h1 className="text-2xl font-semibold mb-6">Deadlines</h1>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
        </div>
      )}

      {!isLoading && !deadlines?.length && (
        <div className="text-center py-20">
          <Calendar className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">Nothing due soon. You&apos;re all caught up.</p>
        </div>
      )}

      {ORDER.map((bucket) => {
        const items = groups[bucket];
        if (!items?.length) return null;
        const isOverdueBucket = bucket === 'Overdue';
        return (
          <div key={bucket} className="mb-6">
            <h2 className={cn('text-xs font-semibold uppercase tracking-wider mb-2', isOverdueBucket ? 'text-red-400' : 'text-muted-foreground')}>
              {bucket}
            </h2>
            <div className="space-y-1.5">
              {items.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  className="flex items-center gap-3 px-4 py-3 helm-surface rounded-lg helm-surface-hover"
                >
                  {item.type === 'task' ? (
                    <AlertCircle className={cn('w-4 h-4 flex-shrink-0', item.overdue ? 'text-red-400' : 'text-muted-foreground')} />
                  ) : (
                    <FolderOpen className={cn('w-4 h-4 flex-shrink-0', item.overdue ? 'text-red-400' : 'text-muted-foreground')} />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                  </div>
                  <Badge variant="secondary" className="text-xs flex-shrink-0">
                    {item.type === 'task' ? 'Task' : 'Project'}
                  </Badge>
                  <span className={cn('text-xs font-mono flex-shrink-0', item.overdue ? 'text-red-400' : 'text-muted-foreground')}>
                    {getDayLabel(item.days_until, item.overdue)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
