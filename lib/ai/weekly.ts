import type { SupabaseClient } from '@supabase/supabase-js';
import type { WeeklyReview, WeeklyContext, TaskContext } from '@/types';
import { getModel } from '@/lib/llm/client';
import { buildWeeklyReviewPrompt } from '@/lib/llm/prompts';
import { extractText } from '@/lib/llm/parsers';
import { format, subDays, startOfDay } from 'date-fns';

export async function buildWeeklyContext(
  userId: string,
  supabase: SupabaseClient
): Promise<WeeklyContext> {
  const today = startOfDay(new Date());
  const weekStart = subDays(today, 7);
  
  const weekStartStr = format(weekStart, 'yyyy-MM-dd');
  const todayStr = format(today, 'yyyy-MM-dd');

  const [completedRes, slippedRes, projectsRes] = await Promise.all([
    // Completed this week
    supabase
      .from('tasks')
      .select('id, title, status, effort, due_date, priority_override, created_at, ai_score')
      .eq('user_id', userId)
      .eq('status', 'done')
      .gte('completed_at', weekStart.toISOString()),

    // Slipped tasks (due this week but not done)
    supabase
      .from('tasks')
      .select('id, title, status, effort, due_date, priority_override, created_at, ai_score')
      .eq('user_id', userId)
      .neq('status', 'done')
      .gte('due_date', weekStartStr)
      .lt('due_date', todayStr),

    // Active projects
    supabase
      .from('projects')
      .select('id, name, risk_level')
      .eq('user_id', userId)
      .eq('status', 'active'),
  ]);

  const toTaskContext = (t: Record<string, unknown>): TaskContext => ({
    task_id: t.id as string,
    title: t.title as string,
    status: t.status as string,
    effort: t.effort as string | undefined,
    due_date: t.due_date as string | undefined,
    priority_override: t.priority_override as number | undefined,
    created_at: t.created_at as string,
    ai_score: t.ai_score as number | undefined,
  });

  const projects = projectsRes.data || [];
  
  // Calculate completion_pct for projects
  const projectDeltas = await Promise.all(
    projects.map(async (p: Record<string, unknown>) => {
      const { data: tasks } = await supabase
        .from('tasks')
        .select('status')
        .eq('project_id', p.id);
        
      const total = tasks?.length ?? 0;
      const done = tasks?.filter((t: Record<string, unknown>) => t.status === 'done').length ?? 0;
      const completion_pct = total > 0 ? Math.round((done / total) * 100) : 0;
      
      return {
        name: p.name as string,
        risk_level: p.risk_level as string,
        completion_pct,
      };
    })
  );

  return {
    week_start: weekStartStr,
    week_end: todayStr,
    tasksCompleted: (completedRes.data || []).map(toTaskContext),
    tasksSlipped: (slippedRes.data || []).map(toTaskContext),
    projectDeltas,
  };
}

export async function generateWeeklyReview(
  userId: string,
  supabase: SupabaseClient
): Promise<WeeklyReview> {
  const today = startOfDay(new Date());
  // Get the most recent Monday (or just 7 days ago if we treat "week_start" flexibly)
  // For simplicity, we just use subDays(7) as the week start.
  const weekStart = subDays(today, 7);
  const weekStartStr = format(weekStart, 'yyyy-MM-dd');

  // Check cache
  const { data: existing } = await supabase
    .from('weekly_reviews')
    .select('*')
    .eq('user_id', userId)
    .eq('week_start', weekStartStr)
    .single();

  if (existing) return existing as WeeklyReview;

  // Generate
  const context = await buildWeeklyContext(userId, supabase);
  const prompt = buildWeeklyReviewPrompt(context);

  let content = '';
  try {
    const model = getModel();
    const result = await model.generateContent(prompt);
    content = extractText(result.response);
  } catch (err) {
    console.error('[generateWeeklyReview] Gemini failed:', err);
    throw new Error('Failed to generate weekly review. Please try again.');
  }

  // Store in DB
  const { data, error } = await supabase
    .from('weekly_reviews')
    .insert({
      user_id: userId,
      week_start: weekStartStr,
      content,
      metadata: {
        tasks_completed: context.tasksCompleted.length,
        tasks_slipped: context.tasksSlipped.length,
        projects_reviewed: context.projectDeltas.length,
      },
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to store weekly review: ${error.message}`);
  return data as WeeklyReview;
}

export async function regenerateWeeklyReview(
  userId: string,
  supabase: SupabaseClient
): Promise<WeeklyReview> {
  const today = startOfDay(new Date());
  const weekStartStr = format(subDays(today, 7), 'yyyy-MM-dd');

  // Delete existing
  await supabase
    .from('weekly_reviews')
    .delete()
    .eq('user_id', userId)
    .eq('week_start', weekStartStr);

  // Generate fresh
  return generateWeeklyReview(userId, supabase);
}
