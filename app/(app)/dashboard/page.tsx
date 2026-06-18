'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Plus, Sparkles, CheckCircle2, Calendar, FolderOpen, ArrowRight, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { TaskCard } from '@/components/app/task-card';
import { RiskBadge } from '@/components/ai/risk-badge';
import { TaskForm } from '@/components/app/task-form';
import { useTasks, useCreateTask } from '@/hooks/use-tasks';
import { useProjects } from '@/hooks/use-projects';
import type { DailyBriefing, DeadlineItem, Task, Project } from '@/types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// Quick add component
function QuickAdd({ projects }: { projects: Project[] }) {
  const [title, setTitle] = useState('');
  const createTask = useCreateTask();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await createTask.mutateAsync({ title: title.trim() });
    setTitle('');
    toast.success('Task added');
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 mt-3">
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task... (press Enter)"
        className="flex-1 text-sm"
        disabled={createTask.isPending}
      />
      <Button type="submit" size="sm" disabled={!title.trim() || createTask.isPending}>
        {createTask.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
      </Button>
    </form>
  );
}

// Condensed briefing card
function BriefingWidget() {
  const { data: briefing, isLoading, error } = useQuery<DailyBriefing>({
    queryKey: ['briefing'],
    queryFn: async () => {
      const res = await fetch('/api/ai/briefing');
      if (!res.ok) throw new Error();
      return (await res.json()).data;
    },
    staleTime: 5 * 60 * 1000,
  });

  // Extract Focus Recommendation from markdown
  const focusMatch = briefing?.content.match(/## Focus Recommendation\n([\s\S]*?)(?=\n## |\n*$)/);
  const focusText = focusMatch?.[1]?.trim();

  // Extract Today's Top Priorities first 3 items
  const prioritiesMatch = briefing?.content.match(/## Today's Top Priorities\n([\s\S]*?)(?=\n## |\n*$)/);
  const prioritiesText = prioritiesMatch?.[1]?.trim();

  return (
    <div className="helm-surface rounded-xl p-5 mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold">Today&apos;s Briefing</h2>
          <span className="text-xs text-muted-foreground">{format(new Date(), 'MMM d')}</span>
        </div>
        <Link href="/briefing" className="flex items-center gap-1 text-xs text-primary hover:underline">
          View full <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {isLoading && (
        <div className="space-y-2">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-3 w-4/6" />
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Couldn&apos;t load briefing.</span>
          <Link href="/briefing" className="text-primary hover:underline">Try again</Link>
        </div>
      )}

      {briefing && !isLoading && (
        <div className="space-y-2">
          {focusText && (
            <div className="bg-primary/10 border border-primary/20 rounded-lg px-3 py-2">
              <p className="text-xs font-medium text-primary mb-0.5">Focus now</p>
              <p className="text-sm text-foreground/90">{focusText}</p>
            </div>
          )}
          {prioritiesText && (
            <div className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
              {prioritiesText.split('\n').slice(0, 3).join(' ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const { data: tasks, isLoading: tasksLoading } = useTasks({ sort: 'ai_score' });
  const { data: projects, isLoading: projectsLoading } = useProjects();

  const { data: deadlines } = useQuery<DeadlineItem[]>({
    queryKey: ['deadlines'],
    queryFn: async () => {
      const res = await fetch('/api/deadlines');
      if (!res.ok) throw new Error();
      return (await res.json()).data;
    },
  });

  const activeTasks = tasks?.filter((t) => t.status !== 'done').slice(0, 7) ?? [];
  const upcomingDeadlines = deadlines?.slice(0, 5) ?? [];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      {/* Page title */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
      </div>

      {/* AI Briefing — full width */}
      <BriefingWidget />

      {/* 3-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Priority Queue */}
        <div className="helm-surface rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">Focus Queue</h2>
              {activeTasks.length > 0 && (
                <span className="text-xs text-muted-foreground">{activeTasks.length}</span>
              )}
            </div>
            <Link href="/tasks" className="text-xs text-primary hover:underline">All tasks →</Link>
          </div>

          {tasksLoading && <div className="space-y-2">{[1,2,3].map(i=><Skeleton key={i} className="h-10 rounded-lg"/>)}</div>}

          {!tasksLoading && activeTasks.length === 0 && (
            <div className="text-center py-6">
              <p className="text-xs text-muted-foreground">Add tasks to see your AI-ranked queue.</p>
            </div>
          )}

          <div className="space-y-0.5">
            {activeTasks.map((task) => (
              <TaskCard key={task.id} task={task} compact />
            ))}
          </div>

          <QuickAdd projects={projects ?? []} />
        </div>

        {/* Upcoming Deadlines */}
        <div className="helm-surface rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">Due Soon</h2>
            </div>
            <Link href="/deadlines" className="text-xs text-primary hover:underline">All →</Link>
          </div>

          {upcomingDeadlines.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-6">Nothing due this week.</p>
          )}

          <div className="space-y-2">
            {upcomingDeadlines.map((item) => (
              <div key={`${item.type}-${item.id}`} className="flex items-center gap-2.5 py-1.5">
                {item.type === 'task' ? (
                  <AlertCircle className={cn('w-3.5 h-3.5 flex-shrink-0', item.overdue ? 'text-red-400' : 'text-muted-foreground')} />
                ) : (
                  <FolderOpen className={cn('w-3.5 h-3.5 flex-shrink-0', item.overdue ? 'text-red-400' : 'text-muted-foreground')} />
                )}
                <p className={cn('text-sm flex-1 truncate', item.overdue && 'text-red-400')}>{item.title}</p>
                <span className="text-xs font-mono text-muted-foreground flex-shrink-0">
                  {item.overdue ? 'overdue' : item.days_until === 0 ? 'today' : `${item.days_until}d`}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Project Health */}
        <div className="helm-surface rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">Projects</h2>
            </div>
            <Link href="/projects" className="text-xs text-primary hover:underline">All →</Link>
          </div>

          {projectsLoading && <div className="space-y-3">{[1,2,3].map(i=><Skeleton key={i} className="h-8 rounded"/>)}</div>}

          {!projectsLoading && (!projects || projects.length === 0) && (
            <p className="text-xs text-muted-foreground text-center py-6">No active projects.</p>
          )}

          <div className="space-y-3">
            {projects?.slice(0, 6).map((project) => (
              <Link key={project.id} href={`/projects/${project.id}`} className="block group">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: project.color }} />
                  <span className="text-sm flex-1 truncate group-hover:text-primary transition-colors">{project.name}</span>
                  <RiskBadge risk={project.risk_level} size="sm" />
                </div>
                <div className="h-1 bg-secondary rounded-full overflow-hidden ml-4">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${project.completion_pct ?? 0}%` }} />
                </div>
                <p className="text-xs text-muted-foreground ml-4 mt-0.5">{project.completion_pct ?? 0}%</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
