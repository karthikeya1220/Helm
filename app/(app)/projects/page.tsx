'use client';

import { useState } from 'react';
import { Plus, FolderOpen } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { RiskBadge } from '@/components/ai/risk-badge';
import { useProjects, useCreateProject, useArchiveProject } from '@/hooks/use-projects';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, MoreHorizontal, Archive } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import type { Project } from '@/types';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

const PROJECT_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b',
  '#10b981', '#06b6d4', '#f97316', '#ef4444',
];

const createSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  target_date: z.string().optional(),
});
type CreateForm = z.infer<typeof createSchema>;

export default function ProjectsPage() {
  const [formOpen, setFormOpen] = useState(false);
  const [selectedColor, setSelectedColor] = useState(PROJECT_COLORS[0]);
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  
  const { data: projects, isLoading } = useProjects(tab === 'archived');
  const createProject = useCreateProject();
  const archiveProject = useArchiveProject();

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
  });

  async function onSubmit(values: CreateForm) {
    await createProject.mutateAsync({ ...values, color: selectedColor });
    reset();
    setFormOpen(false);
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Projects</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{projects?.length ?? 0} {tab} projects</p>
        </div>
        <div className="flex items-center gap-3">
          <Tabs value={tab} onValueChange={(v) => setTab(v as 'active' | 'archived')}>
            <TabsList className="h-9">
              <TabsTrigger value="active" className="text-xs">Active</TabsTrigger>
              <TabsTrigger value="archived" className="text-xs">Archived</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button onClick={() => setFormOpen(true)} size="sm">
            <Plus className="w-4 h-4 mr-1.5" /> New project
          </Button>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading && [1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-40 rounded-xl" />
        ))}

        {!isLoading && (!projects || projects.length === 0) && (
          <div className="col-span-3 text-center py-20">
            <FolderOpen className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No projects yet.</p>
            <Button variant="link" onClick={() => setFormOpen(true)}>Create your first project →</Button>
          </div>
        )}

        {projects?.map((project) => (
          <ProjectCard key={project.id} project={project} onArchive={() => archiveProject.mutate(project.id)} />
        ))}
      </div>

      {/* Create form */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Name *</label>
              <Input placeholder="Project name" {...register('name')} className={errors.name ? 'border-destructive' : ''} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-muted-foreground">Target date</label>
              <Input type="date" {...register('target_date')} />
            </div>
            {/* Color picker */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-muted-foreground">Color</label>
              <div className="flex gap-2">
                {PROJECT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={cn(
                      'w-6 h-6 rounded-full transition-transform',
                      selectedColor === color ? 'scale-125 ring-2 ring-white/50' : 'hover:scale-110'
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createProject.isPending}>
                {createProject.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProjectCard({ project, onArchive }: { project: Project; onArchive: () => void }) {
  const pct = project.completion_pct ?? 0;
  return (
    <Link href={`/projects/${project.id}`} className="block">
      <div className="helm-surface helm-surface-hover rounded-xl overflow-hidden cursor-pointer">
        {/* Color bar */}
        <div className="h-1" style={{ backgroundColor: project.color }} />
        <div className="p-4">
          <div className="flex items-start justify-between gap-2 mb-3">
            <h3 className="font-medium text-sm leading-snug">{project.name}</h3>
            <div className="flex items-center gap-1 flex-shrink-0">
              <RiskBadge risk={project.risk_level} size="sm" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild onClick={(e) => e.preventDefault()}>
                  <button className="p-1 rounded hover:bg-accent">
                    <MoreHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={(e) => { e.preventDefault(); onArchive(); }}>
                    <Archive className="w-3.5 h-3.5 mr-2" /> Archive
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          {/* Progress bar */}
          <div className="mb-2">
            <div className="h-1 bg-secondary rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{pct}% complete</span>
            <span>{project.task_count ?? 0} tasks</span>
          </div>
          {project.target_date && (
            <p className="text-xs text-muted-foreground mt-1.5">
              Due {format(new Date(project.target_date + 'T00:00:00'), 'MMM d, yyyy')}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
