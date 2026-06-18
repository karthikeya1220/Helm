import type { SupabaseClient } from '@supabase/supabase-js';
import type { Project, CreateProjectInput, UpdateProjectInput } from '@/types';

export async function getProjects(
  supabase: SupabaseClient,
  userId: string,
  includeArchived = false
): Promise<Project[]> {
  let query = supabase
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (!includeArchived) {
    query = query.neq('status', 'archived');
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch projects: ${error.message}`);

  // Compute task_count and completion_pct for each project
  const projectsWithStats = await Promise.all(
    (data || []).map(async (project: Project) => {
      const { data: tasks } = await supabase
        .from('tasks')
        .select('id, status')
        .eq('project_id', project.id)
        .eq('user_id', userId);

      const total = tasks?.length ?? 0;
      const done = tasks?.filter((t: any) => t.status === 'done').length ?? 0;
      return {
        ...project,
        task_count: total,
        completion_pct: total > 0 ? Math.round((done / total) * 100) : 0,
      };
    })
  );

  return projectsWithStats;
}

export async function getProjectById(
  supabase: SupabaseClient,
  userId: string,
  projectId: string
): Promise<Project | null> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .eq('user_id', userId)
    .single();

  if (error) return null;

  // Compute stats
  const { data: tasks } = await supabase
    .from('tasks')
    .select('id, status')
    .eq('project_id', projectId)
    .eq('user_id', userId);

  const total = tasks?.length ?? 0;
  const done = tasks?.filter((t: any) => t.status === 'done').length ?? 0;

  return {
    ...(data as Project),
    task_count: total,
    completion_pct: total > 0 ? Math.round((done / total) * 100) : 0,
  };
}

export async function createProject(
  supabase: SupabaseClient,
  userId: string,
  input: CreateProjectInput
): Promise<Project> {
  const { data, error } = await supabase
    .from('projects')
    .insert({ ...input, user_id: userId })
    .select()
    .single();

  if (error) throw new Error(`Failed to create project: ${error.message}`);
  return data as Project;
}

export async function updateProject(
  supabase: SupabaseClient,
  userId: string,
  projectId: string,
  input: UpdateProjectInput
): Promise<Project> {
  const { data, error } = await supabase
    .from('projects')
    .update(input)
    .eq('id', projectId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throw new Error(`Failed to update project: ${error.message}`);
  return data as Project;
}

export async function archiveProject(
  supabase: SupabaseClient,
  userId: string,
  projectId: string
): Promise<Project> {
  return updateProject(supabase, userId, projectId, { status: 'archived' });
}
