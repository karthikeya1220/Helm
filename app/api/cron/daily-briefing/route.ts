import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { generateBriefing } from '@/lib/ai/briefing';
import { format, subDays } from 'date-fns';

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServiceClient();
  const sevenDaysAgo = subDays(new Date(), 7).toISOString();

  try {
    // Get users active in last 7 days (had auth event or task updates)
    const { data: activeUsers } = await supabase
      .from('tasks')
      .select('user_id')
      .gte('updated_at', sevenDaysAgo);

    const userIds = [...new Set((activeUsers || []).map((r: any) => r.user_id))];
    console.log(`[cron/daily-briefing] Pre-generating for ${userIds.length} users`);

    let generated = 0;
    for (const userId of userIds) {
      try {
        await generateBriefing(userId, supabase);
        generated++;
      } catch (err) {
        console.error(`[cron/daily-briefing] Failed for user ${userId}:`, err);
      }
    }

    return NextResponse.json({ success: true, briefings_generated: generated });
  } catch (err) {
    console.error('[cron/daily-briefing] Fatal:', err);
    return NextResponse.json({ error: 'Cron failed' }, { status: 500 });
  }
}
