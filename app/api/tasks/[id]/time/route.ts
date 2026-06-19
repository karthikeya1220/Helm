import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';

const logTimeSchema = z.object({
  duration_minutes: z.number().int().positive(),
  notes: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { duration_minutes, notes } = logTimeSchema.parse(body);

    const { data, error } = await supabase
      .from('time_logs')
      .insert({
        task_id: params.id,
        user_id: user.id,
        duration_minutes,
        notes,
        started_at: new Date(Date.now() - duration_minutes * 60000).toISOString(),
        ended_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) {
      console.error('Time log error:', error);
      return NextResponse.json({ error: 'Failed to log time' }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
