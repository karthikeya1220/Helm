'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { TaskCard } from '@/components/app/task-card';
import { TaskForm } from '@/components/app/task-form';
import { LogTimeDialog } from '@/components/app/log-time-dialog';
import { useTasks } from '@/hooks/use-tasks';
import { useProjects } from '@/hooks/use-projects';
import type { Task } from '@/types';

export default function TasksPage() {
  const [status, setStatus] = useState('all');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [subtaskParentId, setSubtaskParentId] = useState<string | undefined>();
  const [logTimeTask, setLogTimeTask] = useState<Task | null>(null);

  const { data: tasks, isLoading } = useTasks({ status: status !== 'all' ? status : undefined, sort: 'ai_score' });
  const { data: projects = [] } = useProjects();

  function handleEdit(task: Task) {
    setEditingTask(task);
    setSubtaskParentId(undefined);
    setFormOpen(true);
  }

  function handleAdd() {
    setEditingTask(null);
    setSubtaskParentId(undefined);
    setFormOpen(true);
  }

  function handleAddSubtask(parentId: string) {
    setEditingTask(null);
    setSubtaskParentId(parentId);
    setFormOpen(true);
  }

  function handleLogTime(task: Task) {
    setLogTimeTask(task);
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Tasks</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {tasks?.length ?? 0} task{tasks?.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button onClick={handleAdd} size="sm">
          <Plus className="w-4 h-4 mr-1.5" /> Add task
        </Button>
      </div>

      {/* Filter bar */}
      <Tabs value={status} onValueChange={setStatus} className="mb-4">
        <TabsList className="bg-secondary">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="todo">Todo</TabsTrigger>
          <TabsTrigger value="in_progress">In Progress</TabsTrigger>
          <TabsTrigger value="done">Done</TabsTrigger>
          <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Task list */}
      <div className="space-y-1">
        {isLoading && (
          <>
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-2.5">
                <Skeleton className="w-4 h-4 rounded-full" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="w-8 h-4" />
              </div>
            ))}
          </>
        )}

        {!isLoading && (!tasks || tasks.length === 0) && (
          <div className="text-center py-16">
            <p className="text-muted-foreground text-sm">
              {status !== 'all' ? 'No tasks match your filters.' : 'No tasks yet.'}
            </p>
            {status !== 'all' ? (
              <Button variant="link" className="mt-1 text-sm" onClick={() => setStatus('all')}>
                Clear filters
              </Button>
            ) : (
              <Button variant="link" className="mt-1 text-sm" onClick={handleAdd}>
                Add your first task →
              </Button>
            )}
          </div>
        )}

        {(() => {
          const topLevelTasks = tasks?.filter(t => !t.parent_id) || [];
          const subtasksByParent = (tasks || []).reduce((acc, t) => {
            if (t.parent_id) {
              if (!acc[t.parent_id]) acc[t.parent_id] = [];
              acc[t.parent_id].push(t);
            }
            return acc;
          }, {} as Record<string, Task[]>);

          return topLevelTasks.map((task) => (
            <div key={task.id} className="space-y-1">
              <TaskCard 
                task={task} 
                onEdit={handleEdit} 
                onAddSubtask={() => handleAddSubtask(task.id)} 
                onLogTime={() => handleLogTime(task)}
              />
              {subtasksByParent[task.id] && subtasksByParent[task.id].length > 0 && (
                <div className="pl-6 ml-2.5 border-l border-border/40 space-y-1">
                  {subtasksByParent[task.id].map(subtask => (
                    <TaskCard 
                      key={subtask.id} 
                      task={subtask} 
                      onEdit={handleEdit} 
                      onLogTime={() => handleLogTime(subtask)}
                      compact 
                    />
                  ))}
                </div>
              )}
            </div>
          ));
        })()}
      </div>

      <TaskForm
        open={formOpen}
        onOpenChange={setFormOpen}
        task={editingTask}
        projects={projects}
        defaultParentId={subtaskParentId}
      />
      
      <LogTimeDialog
        open={!!logTimeTask}
        onOpenChange={(open) => !open && setLogTimeTask(null)}
        task={logTimeTask}
      />
    </div>
  );
}
