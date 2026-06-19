'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import type { Task } from '@/types';
import { useLogTime } from '@/hooks/use-tasks';

const logTimeSchema = z.object({
  duration_minutes: z.coerce.number().int().min(1, 'Must be at least 1 minute'),
  notes: z.string().optional(),
});

type LogTimeValues = z.infer<typeof logTimeSchema>;

interface LogTimeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
}

export function LogTimeDialog({ open, onOpenChange, task }: LogTimeDialogProps) {
  const logTime = useLogTime();
  
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LogTimeValues>({
    resolver: zodResolver(logTimeSchema),
    defaultValues: {
      duration_minutes: 30,
      notes: '',
    },
  });

  // Reset form when dialog opens
  if (!open && logTime.isSuccess) {
    logTime.reset();
  }

  async function onSubmit(values: LogTimeValues) {
    if (!task) return;
    await logTime.mutateAsync({
      taskId: task.id,
      durationMinutes: values.duration_minutes,
      notes: values.notes,
    });
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Log Time</DialogTitle>
          <DialogDescription>
            Record how much time you spent on "{task?.title}"
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <div className="space-y-1">
            <label htmlFor="duration" className="text-sm font-medium">Duration (minutes) *</label>
            <Input
              id="duration"
              type="number"
              min={1}
              {...register('duration_minutes')}
              className={errors.duration_minutes ? 'border-destructive' : ''}
            />
            {errors.duration_minutes && <p className="text-xs text-destructive">{errors.duration_minutes.message}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="notes" className="text-sm font-medium text-muted-foreground">Notes (optional)</label>
            <Textarea
              id="notes"
              placeholder="What did you work on?"
              rows={2}
              {...register('notes')}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={logTime.isPending}>
              {logTime.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Save Time
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
