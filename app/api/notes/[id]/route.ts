import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/supabase/server';
import { getNoteById, updateNote, deleteNote } from '@/lib/db/notes';

const updateNoteSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  content: z.string().optional(),
  project_id: z.string().uuid().optional(),
  task_id: z.string().uuid().optional(),
  tags: z.array(z.string()).optional(),
});


export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const supabase = await createClient();
    const note = await getNoteById(supabase, user.id, id);
    if (!note) return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    return NextResponse.json({ data: note });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: 'Failed to fetch note' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const supabase = await createClient();

    const existing = await getNoteById(supabase, user.id, id);
    if (!existing) return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    if (existing.user_id !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const parsed = updateNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
    }

    const note = await updateNote(supabase, user.id, id, parsed.data);
    return NextResponse.json({ data: note });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: 'Failed to update note' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const supabase = await createClient();

    const existing = await getNoteById(supabase, user.id, id);
    if (!existing) return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    if (existing.user_id !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    await deleteNote(supabase, user.id, id);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: 'Failed to delete note' }, { status: 500 });
  }
}
