import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/supabase/server';
import { getTaskById, updateTask, deleteTask } from '@/lib/db/tasks';

const updateTaskSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  project_id: z.string().uuid().optional(),
  due_date: z.string().optional(),
  effort: z.enum(['S', 'M', 'L']).optional(),
  priority_override: z.number().int().min(1).max(5).optional(),
  status: z.enum(['todo', 'in_progress', 'done', 'cancelled']).optional(),
  tags: z.array(z.string()).optional(),
  sort_order: z.number().int().optional(),
});


export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const supabase = await createClient();

    const existing = await getTaskById(supabase, user.id, id);
    if (!existing) return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    if (existing.user_id !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const parsed = updateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
    }

    const task = await updateTask(supabase, user.id, id, parsed.data);
    return NextResponse.json({ data: task });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[PUT /api/tasks/[id]]', err);
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const supabase = await createClient();

    const existing = await getTaskById(supabase, user.id, id);
    if (!existing) return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    if (existing.user_id !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    await deleteTask(supabase, user.id, id);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[DELETE /api/tasks/[id]]', err);
    return NextResponse.json({ error: 'Failed to delete task' }, { status: 500 });
  }
}
