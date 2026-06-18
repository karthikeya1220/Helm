import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { updateAllProjectRisks } from '@/lib/ai/risk';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get('secret');

    // Verify cron secret if set in env
    if (process.env.CRON_SECRET && secret !== process.env.CRON_SECRET) {
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const supabase = await createClient();

    // Fetch all active profiles
    const { data: profiles, error } = await supabase.from('profiles').select('id');
    
    if (error) {
      throw new Error(`Failed to fetch profiles: ${error.message}`);
    }

    if (!profiles || profiles.length === 0) {
      return NextResponse.json({ message: 'No profiles found' });
    }

    // Update risks for each user's projects
    let updatedCount = 0;
    for (const profile of profiles) {
      await updateAllProjectRisks(profile.id, supabase);
      updatedCount++;
    }

    return NextResponse.json({ 
      success: true, 
      message: `Computed project risks for ${updatedCount} users.` 
    });

  } catch (err: unknown) {
    console.error('[GET /api/cron/risk]', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed to compute project risks' }, { status: 500 });
  }
}
