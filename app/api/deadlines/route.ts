import { NextResponse } from 'next/server';
import { createClient, requireUser } from '@/lib/supabase/server';
import { differenceInDays, isAfter, startOfDay } from 'date-fns';
import type { DeadlineItem } from '@/types';

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const today = startOfDay(new Date());
    const in30Days = new Date(today);
    in30Days.setDate(in30Days.getDate() + 30);

    // Fetch tasks with due dates
    const { data: tasks } = await supabase
      .from('tasks')
      .select('id, title, due_date, status')
      .eq('user_id', user.id)
      .neq('status', 'done')
      .neq('status', 'cancelled')
      .not('due_date', 'is', null);

    // Fetch projects with target dates
    const { data: projects } = await supabase
      .from('projects')
      .select('id, name, target_date, status')
      .eq('user_id', user.id)
      .neq('status', 'archived')
      .not('target_date', 'is', null);

    const deadlines: DeadlineItem[] = [];

    for (const task of tasks || []) {
      const date = startOfDay(new Date(task.due_date));
      const daysUntil = differenceInDays(date, today);
      const overdue = !isAfter(date, today) && daysUntil < 0;

      // Include overdue + within 30 days
      if (overdue || daysUntil <= 30) {
        deadlines.push({
          id: task.id,
          type: 'task',
          title: task.title,
          date: task.due_date,
          status: task.status,
          overdue,
          days_until: daysUntil,
        });
      }
    }

    for (const project of projects || []) {
      const date = startOfDay(new Date(project.target_date));
      const daysUntil = differenceInDays(date, today);
      const overdue = !isAfter(date, today) && daysUntil < 0;

      if (overdue || daysUntil <= 30) {
        deadlines.push({
          id: project.id,
          type: 'project',
          title: project.name,
          date: project.target_date,
          status: project.status,
          overdue,
          days_until: daysUntil,
        });
      }
    }

    // Sort: overdue first (by absolute days), then by date ascending
    deadlines.sort((a, b) => {
      if (a.overdue && !b.overdue) return -1;
      if (!a.overdue && b.overdue) return 1;
      return a.days_until - b.days_until;
    });

    return NextResponse.json({ data: deadlines });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[GET /api/deadlines]', err);
    return NextResponse.json({ error: 'Failed to fetch deadlines' }, { status: 500 });
  }
}
