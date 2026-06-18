import { NextResponse } from 'next/server';
import { createClient, requireUser } from '@/lib/supabase/server';
import { extractTasksFromNote } from '@/lib/ai/notes';

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const body = await request.json();
    const { note_id } = body;

    if (!note_id) {
      return NextResponse.json({ error: 'note_id is required' }, { status: 400 });
    }

    // Fetch the note to get its content and project_id
    const { data: note, error: noteError } = await supabase
      .from('notes')
      .select('content, project_id')
      .eq('id', note_id)
      .eq('user_id', user.id)
      .single();

    if (noteError || !note) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    if (!note.content) {
      return NextResponse.json({ data: [] }); // No content to extract from
    }

    // Extract tasks
    const extractedTasks = await extractTasksFromNote(note.content);

    if (extractedTasks.length === 0) {
      return NextResponse.json({ data: [] });
    }

    // Insert tasks into database
    const tasksToInsert = extractedTasks.map((t) => ({
      user_id: user.id,
      project_id: note.project_id, // Link to same project
      title: t.title,
      description: t.description,
      effort: t.effort || 'M',
      priority_override: t.priority_override || 3,
      status: 'todo',
    }));

    const { data: insertedTasks, error: insertError } = await supabase
      .from('tasks')
      .insert(tasksToInsert)
      .select('id, title');

    if (insertError) {
      throw new Error(`Failed to insert tasks: ${insertError.message}`);
    }

    return NextResponse.json({ data: insertedTasks });
  } catch (err: unknown) {
    console.error('[POST /api/ai/notes/extract]', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed to extract tasks' }, { status: 500 });
  }
}
