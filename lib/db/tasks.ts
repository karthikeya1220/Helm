import type { SupabaseClient } from '@supabase/supabase-js';
import type { Task, CreateTaskInput, UpdateTaskInput, TaskContext } from '@/types';

export async function getTasks(
  supabase: SupabaseClient,
  userId: string,
  options?: { status?: string; projectId?: string; sort?: 'ai_score' | 'due_date' | 'created_at' }
): Promise<Task[]> {
  let query = supabase
    .from('tasks')
    .select(`
      *,
      project:projects(id, name, color)
    `)
    .eq('user_id', userId);

  if (options?.status && options.status !== 'all') {
    query = query.eq('status', options.status);
  }
  if (options?.projectId) {
    query = query.eq('project_id', options.projectId);
  }

  const sort = options?.sort ?? 'ai_score';
  if (sort === 'ai_score') {
    query = query.order('ai_score', { ascending: false, nullsFirst: false });
  } else if (sort === 'due_date') {
    query = query.order('due_date', { ascending: true, nullsFirst: false });
  } else {
    query = query.order('created_at', { ascending: false });
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch tasks: ${error.message}`);
  return data as Task[];
}

export async function getTaskById(
  supabase: SupabaseClient,
  userId: string,
  taskId: string
): Promise<Task | null> {
  const { data, error } = await supabase
    .from('tasks')
    .select('*, project:projects(id, name, color)')
    .eq('id', taskId)
    .eq('user_id', userId)
    .single();

  if (error) return null;
  return data as Task;
}

export async function createTask(
  supabase: SupabaseClient,
  userId: string,
  input: CreateTaskInput
): Promise<Task> {
  const { data, error } = await supabase
    .from('tasks')
    .insert({ ...input, user_id: userId })
    .select('*, project:projects(id, name, color)')
    .single();

  if (error) throw new Error(`Failed to create task: ${error.message}`);
  return data as Task;
}

export async function updateTask(
  supabase: SupabaseClient,
  userId: string,
  taskId: string,
  input: UpdateTaskInput
): Promise<Task> {
  const { data, error } = await supabase
    .from('tasks')
    .update(input)
    .eq('id', taskId)
    .eq('user_id', userId)
    .select('*, project:projects(id, name, color)')
    .single();

  if (error) throw new Error(`Failed to update task: ${error.message}`);
  return data as Task;
}

export async function deleteTask(
  supabase: SupabaseClient,
  userId: string,
  taskId: string
): Promise<void> {
  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('user_id', userId);

  if (error) throw new Error(`Failed to delete task: ${error.message}`);
}

export async function completeTask(
  supabase: SupabaseClient,
  userId: string,
  taskId: string
): Promise<Task> {
  // Fetch current status
  const task = await getTaskById(supabase, userId, taskId);
  if (!task) throw new Error('Task not found');

  const isDone = task.status === 'done';
  const newStatus = isDone ? 'todo' : 'done';
  const completedAt = isDone ? null : new Date().toISOString();

  const { data, error } = await supabase
    .from('tasks')
    .update({ status: newStatus, completed_at: completedAt })
    .eq('id', taskId)
    .eq('user_id', userId)
    .select('*, project:projects(id, name, color)')
    .single();

  if (error) throw new Error(`Failed to complete task: ${error.message}`);
  return data as Task;
}

export async function getTasksForScoring(
  supabase: SupabaseClient,
  userId: string
): Promise<TaskContext[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select(`
      id,
      title,
      status,
      effort,
      due_date,
      priority_override,
      created_at,
      ai_score,
      project:projects(target_date)
    `)
    .eq('user_id', userId)
    .neq('status', 'done')
    .neq('status', 'cancelled');

  if (error) throw new Error(`Failed to fetch tasks for scoring: ${error.message}`);

  return (data || []).map((t: any) => ({
    task_id: t.id,
    title: t.title,
    status: t.status,
    effort: t.effort,
    due_date: t.due_date,
    priority_override: t.priority_override,
    project_deadline: t.project?.target_date,
    created_at: t.created_at,
    ai_score: t.ai_score,
  }));
}
