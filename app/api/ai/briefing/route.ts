import { NextResponse } from 'next/server';
import { createClient, requireUser } from '@/lib/supabase/server';
import { generateBriefing, regenerateBriefing, MAX_BRIEFING_REGENERATIONS } from '@/lib/ai/briefing';

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const briefing = await generateBriefing(user.id, supabase);
    return NextResponse.json({ data: briefing });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[GET /api/ai/briefing]', err);
    return NextResponse.json({ error: err.message || 'Failed to get briefing' }, { status: 500 });
  }
}

export async function POST() {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const briefing = await regenerateBriefing(user.id, supabase);
    return NextResponse.json({ data: briefing });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[POST /api/ai/briefing]', err);
    const status = err.message?.includes('limit') ? 429 : 500;
    return NextResponse.json({ error: err.message || 'Failed to regenerate briefing' }, { status });
  }
}
