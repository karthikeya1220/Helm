import type { SupabaseClient } from '@supabase/supabase-js';
import type { Project } from '@/types';
import { differenceInDays, subDays } from 'date-fns';

export function computeProjectRisk(
  project: Project,
  completionPct: number
): Project['risk_level'] {
  const today = new Date();
  const targetDate = project.target_date ? new Date(project.target_date) : null;
  const lastActivity = project.last_activity_at ? new Date(project.last_activity_at) : null;

  // Overdue: past target date and not completed
  if (targetDate && targetDate < today && project.status !== 'completed') {
    return 'overdue';
  }

  // Stalled: no activity in 7 days and still active
  if (lastActivity && project.status === 'active') {
    const daysSinceActivity = differenceInDays(today, lastActivity);
    if (daysSinceActivity >= 7) {
      return 'stalled';
    }
  }

  // At risk: deadline within 14 days and < 50% done
  if (targetDate) {
    const daysUntil = differenceInDays(targetDate, today);
    if (daysUntil <= 14 && daysUntil >= 0 && completionPct < 50) {
      return 'at_risk';
    }
  }

  return 'none';
}

export async function updateAllProjectRisks(
  userId: string,
  supabase: SupabaseClient
): Promise<void> {
  const { data: projects } = await supabase
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active');

  if (!projects?.length) return;

  await Promise.allSettled(
    projects.map(async (project: Project) => {
      const { data: tasks } = await supabase
        .from('tasks')
        .select('id, status')
        .eq('project_id', project.id)
        .eq('user_id', userId);

      const total = tasks?.length ?? 0;
      const done = tasks?.filter((t: any) => t.status === 'done').length ?? 0;
      const completionPct = total > 0 ? (done / total) * 100 : 0;

      const riskLevel = computeProjectRisk(project, completionPct);

      // Only update if changed
      if (riskLevel !== project.risk_level) {
        await supabase
          .from('projects')
          .update({ risk_level: riskLevel, risk_computed_at: new Date().toISOString() })
          .eq('id', project.id)
          .eq('user_id', userId);
      }
    })
  );
}
