'use client';

import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Task, CreateTaskInput, UpdateTaskInput } from '@/types';

async function fetchTasks(params: { status?: string; projectId?: string; sort?: string }) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.projectId) query.set('project_id', params.projectId);
  if (params.sort) query.set('sort', params.sort);

  const res = await fetch(`/api/tasks?${query}`);
  if (!res.ok) throw new Error('Failed to fetch tasks');
  const json = await res.json();
  return json.data as Task[];
}

export function useTasks(options?: { status?: string; projectId?: string; sort?: string }) {
  return useQuery({
    queryKey: ['tasks', options],
    queryFn: () => fetchTasks(options ?? {}),
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateTaskInput) => {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error('Failed to create task');
      return (await res.json()).data as Task;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      // Trigger async scoring (fire and forget)
      fetch('/api/ai/score-tasks', { method: 'POST' }).catch(() => {});
    },
    onError: () => toast.error('Failed to create task'),
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateTaskInput & { id: string }) => {
      const res = await fetch(`/api/tasks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error('Failed to update task');
      return (await res.json()).data as Task;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
    onError: () => toast.error('Failed to update task'),
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete task');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
    onError: () => toast.error('Failed to delete task'),
  });
}

export function useCompleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/tasks/${id}/complete`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to complete task');
      return (await res.json()).data as Task;
    },
    onMutate: async (id: string) => {
      // Optimistic update
      await qc.cancelQueries({ queryKey: ['tasks'] });
      const previous = qc.getQueriesData({ queryKey: ['tasks'] });
      qc.setQueriesData({ queryKey: ['tasks'] }, (old: Task[] | undefined) =>
        old?.map((t) =>
          t.id === id ? { ...t, status: t.status === 'done' ? 'todo' : 'done' } : t
        )
      );
      return { previous };
    },
    onError: (_err, _id, context: any) => {
      if (context?.previous) {
        context.previous.forEach(([queryKey, data]: any) => {
          qc.setQueryData(queryKey, data);
        });
      }
      toast.error('Failed to update task');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });
}

export function useLogTime() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ taskId, durationMinutes, notes }: { taskId: string; durationMinutes: number; notes?: string }) => {
      const res = await fetch(`/api/tasks/${taskId}/time`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ duration_minutes: durationMinutes, notes }),
      });
      if (!res.ok) throw new Error('Failed to log time');
      return (await res.json()).data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      toast.success('Time logged successfully');
    },
    onError: () => toast.error('Failed to log time'),
  });
}
