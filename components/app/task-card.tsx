'use client';

import { useState } from 'react';
import { format, isPast, startOfDay } from 'date-fns';
import { MoreHorizontal, Circle, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Task } from '@/types';
import { PriorityScoreBadge } from '@/components/ai/priority-score-badge';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useCompleteTask, useDeleteTask, useUpdateTask } from '@/hooks/use-tasks';

interface TaskCardProps {
  task: Task;
  onEdit?: (task: Task) => void;
  onAddSubtask?: () => void;
  onLogTime?: () => void;
  compact?: boolean;
}

export function TaskCard({ task, onEdit, onAddSubtask, onLogTime, compact = false }: TaskCardProps) {
  const [showDelete, setShowDelete] = useState(false);
  const completeTask = useCompleteTask();
  const deleteTask = useDeleteTask();
  const updateTask = useUpdateTask();

  const isDone = task.status === 'done';
  const isOverdue =
    !isDone && task.due_date && isPast(startOfDay(new Date(task.due_date + 'T00:00:00')));

  function handleComplete() {
    completeTask.mutate(task.id);
  }

  function handleDelete() {
    deleteTask.mutate(task.id);
    setShowDelete(false);
  }

  function handleCancel() {
    updateTask.mutate({ id: task.id, status: 'cancelled' });
  }

  return (
    <>
      <div
        className={cn(
          'flex items-center gap-3 px-3 py-2.5 rounded-lg helm-surface-hover border border-transparent hover:border-border/50 group transition-all',
          isDone && 'opacity-50'
        )}
      >
        {/* Complete checkbox */}
        <button
          onClick={handleComplete}
          disabled={completeTask.isPending}
          className="flex-shrink-0 text-muted-foreground hover:text-primary transition-colors"
          aria-label={isDone ? 'Mark as todo' : 'Mark as done'}
        >
          {isDone ? (
            <CheckCircle2 className="w-4 h-4 text-primary" />
          ) : (
            <Circle className="w-4 h-4" />
          )}
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className={cn('text-sm truncate', isDone && 'line-through text-muted-foreground')}>
            {task.title}
          </p>
          {!compact && (
            <div className="flex items-center gap-2 mt-0.5">
              {/* Project label */}
              {task.project && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <span
                    className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: task.project.color }}
                  />
                  {task.project.name}
                </span>
              )}
              {/* Due date */}
              {task.due_date && (
                <span
                  className={cn(
                    'text-xs font-mono',
                    isOverdue ? 'text-red-400' : 'text-muted-foreground'
                  )}
                >
                  {isOverdue ? '⚠ ' : ''}
                  {format(new Date(task.due_date + 'T00:00:00'), 'MMM d')}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Badges */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {task.effort && !isDone && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-mono">
              {task.effort}
            </Badge>
          )}
          {!isDone && (
            <PriorityScoreBadge score={task.ai_score} reasoning={task.ai_reasoning} size="sm" />
          )}
        </div>

        {/* Actions */}
        {onEdit && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-accent">
                <MoreHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              <DropdownMenuItem onClick={() => onEdit(task)}>
                <Pencil className="w-3.5 h-3.5 mr-2" /> Edit
              </DropdownMenuItem>
              {onAddSubtask && (
                <DropdownMenuItem onClick={() => onAddSubtask()}>
                  <Plus className="w-3.5 h-3.5 mr-2 text-muted-foreground" /> Add Subtask
                </DropdownMenuItem>
              )}
              {onLogTime && !isDone && (
                <DropdownMenuItem onClick={() => onLogTime()}>
                  <Circle className="w-3.5 h-3.5 mr-2 text-muted-foreground" /> Log Time
                </DropdownMenuItem>
              )}
              {task.status !== 'cancelled' && (
                <DropdownMenuItem onClick={handleCancel}>
                  <Circle className="w-3.5 h-3.5 mr-2 text-muted-foreground" /> Cancel
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => setShowDelete(true)}
              >
                <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <AlertDialog open={showDelete} onOpenChange={setShowDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete task?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{task.title}&rdquo; will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
