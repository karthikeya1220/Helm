import type { SupabaseClient } from '@supabase/supabase-js';
import type { DailyBriefing, BriefingContext, TaskContext, DeadlineItem } from '@/types';
import { getModel } from '@/lib/gemini/client';
import { buildBriefingPrompt } from '@/lib/gemini/prompts';
import { extractText } from '@/lib/gemini/parsers';
import { format, subDays, startOfDay } from 'date-fns';

export async function buildBriefingContext(
  userId: string,
  supabase: SupabaseClient
): Promise<BriefingContext> {
  const today = startOfDay(new Date());
  const yesterday = subDays(today, 1);
  const todayStr = format(today, 'yyyy-MM-dd');

  const [topTasksRes, overdueRes, completedYesterdayRes, projectsRes, deadlinesRes] =
    await Promise.all([
      // Top 20 tasks by AI score
      supabase
        .from('tasks')
        .select('id, title, status, effort, due_date, priority_override, created_at, ai_score')
        .eq('user_id', userId)
        .neq('status', 'done')
        .order('ai_score', { ascending: false, nullsFirst: false })
        .limit(20),

      // Overdue tasks
      supabase
        .from('tasks')
        .select('id, title, status, effort, due_date, priority_override, created_at, ai_score')
        .eq('user_id', userId)
        .neq('status', 'done')
        .lt('due_date', todayStr),

      // Completed yesterday
      supabase
        .from('tasks')
        .select('id, title, status, created_at')
        .eq('user_id', userId)
        .eq('status', 'done')
        .gte('completed_at', yesterday.toISOString()),

      // Active projects with risk
      supabase
        .from('projects')
        .select('name, risk_level, target_date')
        .eq('user_id', userId)
        .eq('status', 'active'),

      // Upcoming deadlines (next 7 days)
      supabase
        .from('tasks')
        .select('id, title, due_date, status')
        .eq('user_id', userId)
        .neq('status', 'done')
        .gte('due_date', todayStr)
        .lte('due_date', format(new Date(today.getTime() + 7 * 86400000), 'yyyy-MM-dd'))
        .order('due_date', { ascending: true })
        .limit(10),
    ]);

  const toTaskContext = (t: any): TaskContext => ({
    task_id: t.id,
    title: t.title,
    status: t.status,
    effort: t.effort,
    due_date: t.due_date,
    priority_override: t.priority_override,
    created_at: t.created_at,
    ai_score: t.ai_score,
  });

  const upcomingDeadlines: DeadlineItem[] = (deadlinesRes.data || []).map((t: any) => ({
    id: t.id,
    type: 'task' as const,
    title: t.title,
    date: t.due_date,
    status: t.status,
    overdue: false,
    days_until: Math.ceil((new Date(t.due_date).getTime() - today.getTime()) / 86400000),
  }));

  const projectsAtRisk = (projectsRes.data || [])
    .filter((p: any) => p.risk_level !== 'none')
    .map((p: any) => ({
      name: p.name,
      risk_level: p.risk_level,
      target_date: p.target_date,
    }));

  return {
    today: format(today, 'EEEE, MMMM d, yyyy'),
    topTasks: (topTasksRes.data || []).map(toTaskContext),
    overdueTasks: (overdueRes.data || []).map(toTaskContext),
    upcomingDeadlines,
    completedYesterday: (completedYesterdayRes.data || []).map(toTaskContext),
    projectsAtRisk,
  };
}

export async function generateBriefing(
  userId: string,
  supabase: SupabaseClient
): Promise<DailyBriefing> {
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  // Check cache
  const { data: existing } = await supabase
    .from('daily_briefings')
    .select('*')
    .eq('user_id', userId)
    .eq('briefing_date', todayStr)
    .single();

  if (existing) return existing as DailyBriefing;

  // Generate
  const startMs = Date.now();
  const context = await buildBriefingContext(userId, supabase);
  const prompt = buildBriefingPrompt(context);

  let content = '';
  try {
    const model = getModel();
    const result = await model.generateContent(prompt);
    content = extractText(result.response);
  } catch (err) {
    console.error('[generateBriefing] Gemini failed:', err);
    throw new Error('Failed to generate briefing. Please try again.');
  }

  const generationMs = Date.now() - startMs;

  // Store in DB
  const { data, error } = await supabase
    .from('daily_briefings')
    .insert({
      user_id: userId,
      briefing_date: todayStr,
      content,
      metadata: {
        tasks_analyzed: context.topTasks.length,
        projects_analyzed: context.projectsAtRisk.length,
        generation_ms: generationMs,
      },
      regeneration_count: 0,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to store briefing: ${error.message}`);
  return data as DailyBriefing;
}

export const MAX_BRIEFING_REGENERATIONS = 3;

export async function regenerateBriefing(
  userId: string,
  supabase: SupabaseClient
): Promise<DailyBriefing> {
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const { data: existing } = await supabase
    .from('daily_briefings')
    .select('regeneration_count')
    .eq('user_id', userId)
    .eq('briefing_date', todayStr)
    .single();

  const count = existing?.regeneration_count ?? 0;
  if (count >= MAX_BRIEFING_REGENERATIONS) {
    throw new Error(`Daily regeneration limit (${MAX_BRIEFING_REGENERATIONS}) reached`);
  }

  // Delete existing
  await supabase
    .from('daily_briefings')
    .delete()
    .eq('user_id', userId)
    .eq('briefing_date', todayStr);

  // Generate fresh
  const briefing = await generateBriefing(userId, supabase);

  // Update regeneration count
  await supabase
    .from('daily_briefings')
    .update({ regeneration_count: count + 1 })
    .eq('id', briefing.id);

  return { ...briefing, regeneration_count: count + 1 };
}
