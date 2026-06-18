import { NextResponse } from 'next/server';
import { createClient, requireUser } from '@/lib/supabase/server';
import { getTaskById, completeTask } from '@/lib/db/tasks';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const supabase = await createClient();

    const existing = await getTaskById(supabase, user.id, id);
    if (!existing) return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    if (existing.user_id !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const task = await completeTask(supabase, user.id, id);
    return NextResponse.json({ data: task });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[POST /api/tasks/[id]/complete]', err);
    return NextResponse.json({ error: 'Failed to toggle task completion' }, { status: 500 });
  }
}
