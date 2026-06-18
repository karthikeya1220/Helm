import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { scoreTasks } from '@/lib/ai/scoring';
import { updateAllProjectRisks } from '@/lib/ai/risk';

export async function POST(request: Request) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServiceClient();
  const startedAt = new Date().toISOString();
  console.log(`[cron/score-tasks] Starting at ${startedAt}`);

  try {
    // Get all users with active tasks modified in last 7 days
    const { data: rows } = await supabase
      .from('tasks')
      .select('user_id')
      .neq('status', 'done')
      .neq('status', 'cancelled')
      .gte('updated_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());

    const userIds = [...new Set((rows || []).map((r: any) => r.user_id))];
    console.log(`[cron/score-tasks] Processing ${userIds.length} users`);

    let processedCount = 0;
    for (const userId of userIds) {
      try {
        await Promise.all([
          scoreTasks(userId, supabase),
          updateAllProjectRisks(userId, supabase),
        ]);
        processedCount++;
      } catch (err) {
        console.error(`[cron/score-tasks] Failed for user ${userId}:`, err);
        // Continue processing other users
      }
    }

    console.log(`[cron/score-tasks] Completed: ${processedCount}/${userIds.length} users processed`);
    return NextResponse.json({ success: true, users_processed: processedCount });
  } catch (err) {
    console.error('[cron/score-tasks] Fatal error:', err);
    return NextResponse.json({ error: 'Cron job failed' }, { status: 500 });
  }
}
