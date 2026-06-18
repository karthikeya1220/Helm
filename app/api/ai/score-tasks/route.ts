import { NextResponse } from 'next/server';
import { createClient, requireUser } from '@/lib/supabase/server';
import { scoreTasks } from '@/lib/ai/scoring';
import { updateAllProjectRisks } from '@/lib/ai/risk';

export async function POST() {
  try {
    const user = await requireUser();
    const supabase = await createClient();

    const [scoreResult] = await Promise.all([
      scoreTasks(user.id, supabase),
      updateAllProjectRisks(user.id, supabase),
    ]);

    return NextResponse.json({ data: { updated: scoreResult.updated } });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[POST /api/ai/score-tasks]', err);
    return NextResponse.json({ error: 'Failed to score tasks' }, { status: 500 });
  }
}
