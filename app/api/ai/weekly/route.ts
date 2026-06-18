import { NextResponse } from 'next/server';
import { createClient, requireUser } from '@/lib/supabase/server';
import { generateWeeklyReview, regenerateWeeklyReview } from '@/lib/ai/weekly';

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const review = await generateWeeklyReview(user.id, supabase);
    return NextResponse.json({ data: review });
  } catch (err: unknown) {
    if (err instanceof Response) return err;
    console.error('[GET /api/ai/weekly]', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed to get weekly review' }, { status: 500 });
  }
}

export async function POST() {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const review = await regenerateWeeklyReview(user.id, supabase);
    return NextResponse.json({ data: review });
  } catch (err: unknown) {
    if (err instanceof Response) return err;
    console.error('[POST /api/ai/weekly]', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed to regenerate weekly review' }, { status: 500 });
  }
}
