import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/supabase/server';
import { getTasks, createTask } from '@/lib/db/tasks';

const createTaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  description: z.string().optional(),
  project_id: z.string().uuid().optional(),
  due_date: z.string().optional(),
  effort: z.enum(['S', 'M', 'L']).optional(),
  priority_override: z.number().int().min(1).max(5).optional(),
  tags: z.array(z.string()).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);

    const tasks = await getTasks(supabase, user.id, {
      status: searchParams.get('status') ?? undefined,
      projectId: searchParams.get('project_id') ?? undefined,
      sort: (searchParams.get('sort') as any) ?? 'ai_score',
    });

    return NextResponse.json({ data: tasks });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[GET /api/tasks]', err);
    return NextResponse.json({ error: 'Failed to fetch tasks' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createTaskSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const task = await createTask(supabase, user.id, parsed.data);

    return NextResponse.json({ data: task }, { status: 201 });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[POST /api/tasks]', err);
    return NextResponse.json({ error: 'Failed to create task' }, { status: 500 });
  }
}
