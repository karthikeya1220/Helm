'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { CalendarIcon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import type { Task, Project } from '@/types';
import { useCreateTask, useUpdateTask } from '@/hooks/use-tasks';

const taskFormSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  description: z.string().optional(),
  project_id: z.string().optional(),
  due_date: z.string().optional(),
  effort: z.enum(['S', 'M', 'L']).optional(),
  priority_override: z.number().int().min(1).max(5).optional(),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

interface TaskFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: Task | null;
  projects?: Project[];
  defaultProjectId?: string;
  defaultParentId?: string;
}

export function TaskForm({ open, onOpenChange, task, projects = [], defaultProjectId, defaultParentId }: TaskFormProps) {
  const isEdit = !!task?.id;
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    task?.due_date ? new Date(task.due_date + 'T00:00:00') : undefined
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: task?.title ?? '',
      description: task?.description ?? '',
      project_id: task?.project_id ?? defaultProjectId ?? '',
      effort: task?.effort ?? undefined,
      priority_override: task?.priority_override ?? undefined,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        title: task?.title ?? '',
        description: task?.description ?? '',
        project_id: task?.project_id ?? defaultProjectId ?? '',
        effort: task?.effort ?? undefined,
        priority_override: task?.priority_override ?? undefined,
      });
      setSelectedDate(task?.due_date ? new Date(task.due_date + 'T00:00:00') : undefined);
    }
  }, [open, task, defaultProjectId, reset]);

  async function onSubmit(values: TaskFormValues) {
    const payload = {
      ...values,
      due_date: selectedDate ? format(selectedDate, 'yyyy-MM-dd') : undefined,
      project_id: values.project_id || undefined,
      parent_id: defaultParentId || undefined,
    };

    if (isEdit && task) {
      await updateTask.mutateAsync({ id: task.id, ...payload });
    } else {
      await createTask.mutateAsync(payload);
    }
    onOpenChange(false);
  }

  const effortValue = watch('effort');
  const isPending = createTask.isPending || updateTask.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit task' : 'Add task'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Title */}
          <div className="space-y-1">
            <label htmlFor="task-title" className="text-sm font-medium">Title *</label>
            <Input
              id="task-title"
              placeholder="What needs to be done?"
              {...register('title')}
              className={errors.title ? 'border-destructive' : ''}
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label htmlFor="task-desc" className="text-sm font-medium text-muted-foreground">Description</label>
            <Textarea
              id="task-desc"
              placeholder="Optional context..."
              rows={2}
              {...register('description')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Project */}
            {projects.length > 0 && (
              <div className="space-y-1">
                <label className="text-sm font-medium text-muted-foreground">Project</label>
                <Select onValueChange={(v) => setValue('project_id', v)} defaultValue={task?.project_id ?? defaultProjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No project</SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                          {p.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Due date */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-muted-foreground">Due date</label>
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn('w-full justify-start text-left font-normal', !selectedDate && 'text-muted-foreground')}>
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                    {selectedDate ? format(selectedDate, 'MMM d, yyyy') : 'Pick date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(d) => { setSelectedDate(d); setCalendarOpen(false); }}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Effort */}
          <div className="space-y-1">
            <label className="text-sm font-medium text-muted-foreground">Effort</label>
            <div className="flex gap-2">
              {(['S', 'M', 'L'] as const).map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setValue('effort', e)}
                  className={cn(
                    'flex-1 py-1.5 rounded text-sm font-mono font-medium border transition-colors',
                    effortValue === e
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'border-border text-muted-foreground hover:border-primary/50'
                  )}
                >
                  {e === 'S' ? 'S — Small' : e === 'M' ? 'M — Medium' : 'L — Large'}
                </button>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {isEdit ? 'Save task' : 'Add task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
