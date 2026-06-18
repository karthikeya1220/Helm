import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/supabase/server';
import { getNotes, createNote } from '@/lib/db/notes';

const createNoteSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  content: z.string().optional(),
  project_id: z.string().uuid().optional(),
  task_id: z.string().uuid().optional(),
  tags: z.array(z.string()).optional(),
});


export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);

    const notes = await getNotes(supabase, user.id, {
      projectId: searchParams.get('project_id') ?? undefined,
      taskId: searchParams.get('task_id') ?? undefined,
      query: searchParams.get('q') ?? undefined,
    });

    return NextResponse.json({ data: notes });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: 'Failed to fetch notes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createNoteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
    }

    const supabase = await createClient();
    const note = await createNote(supabase, user.id, parsed.data);
    return NextResponse.json({ data: note }, { status: 201 });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: 'Failed to create note' }, { status: 500 });
  }
}
