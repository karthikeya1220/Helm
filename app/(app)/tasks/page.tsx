'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { TaskCard } from '@/components/app/task-card';
import { TaskForm } from '@/components/app/task-form';
import { useTasks } from '@/hooks/use-tasks';
import { useProjects } from '@/hooks/use-projects';
import type { Task } from '@/types';

export default function TasksPage() {
  const [status, setStatus] = useState('all');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const { data: tasks, isLoading } = useTasks({ status: status !== 'all' ? status : undefined, sort: 'ai_score' });
  const { data: projects = [] } = useProjects();

  function handleEdit(task: Task) {
    setEditingTask(task);
    setFormOpen(true);
  }

  function handleAdd() {
    setEditingTask(null);
    setFormOpen(true);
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

        {tasks?.map((task) => (
          <TaskCard key={task.id} task={task} onEdit={handleEdit} />
        ))}
      </div>

      <TaskForm
        open={formOpen}
        onOpenChange={setFormOpen}
        task={editingTask}
        projects={projects}
      />
    </div>
  );
}
