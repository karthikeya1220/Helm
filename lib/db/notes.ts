import type { SupabaseClient } from '@supabase/supabase-js';
import type { Note, CreateNoteInput, UpdateNoteInput } from '@/types';

export async function getNotes(
  supabase: SupabaseClient,
  userId: string,
  options?: { projectId?: string; taskId?: string; query?: string }
): Promise<Note[]> {
  let dbQuery = supabase
    .from('notes')
    .select(`
      *,
      project:projects(id, name, color),
      task:tasks(id, title)
    `)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (options?.projectId) {
    dbQuery = dbQuery.eq('project_id', options.projectId);
  }
  if (options?.taskId) {
    dbQuery = dbQuery.eq('task_id', options.taskId);
  }
  if (options?.query) {
    // Full-text search using Postgres tsvector
    dbQuery = dbQuery.textSearch('fts', options.query, {
      type: 'plain',
      config: 'english',
    });
  }

  const { data, error } = await dbQuery;
  if (error) throw new Error(`Failed to fetch notes: ${error.message}`);
  return data as Note[];
}

export async function getNoteById(
  supabase: SupabaseClient,
  userId: string,
  noteId: string
): Promise<Note | null> {
  const { data, error } = await supabase
    .from('notes')
    .select(`
      *,
      project:projects(id, name, color),
      task:tasks(id, title)
    `)
    .eq('id', noteId)
    .eq('user_id', userId)
    .single();

  if (error) return null;
  return data as Note;
}

export async function createNote(
  supabase: SupabaseClient,
  userId: string,
  input: CreateNoteInput
): Promise<Note> {
  const { data, error } = await supabase
    .from('notes')
    .insert({ ...input, user_id: userId })
    .select(`*, project:projects(id, name, color), task:tasks(id, title)`)
    .single();

  if (error) throw new Error(`Failed to create note: ${error.message}`);
  return data as Note;
}

export async function updateNote(
  supabase: SupabaseClient,
  userId: string,
  noteId: string,
  input: UpdateNoteInput
): Promise<Note> {
  const { data, error } = await supabase
    .from('notes')
    .update(input)
    .eq('id', noteId)
    .eq('user_id', userId)
    .select(`*, project:projects(id, name, color), task:tasks(id, title)`)
    .single();

  if (error) throw new Error(`Failed to update note: ${error.message}`);
  return data as Note;
}

export async function deleteNote(
  supabase: SupabaseClient,
  userId: string,
  noteId: string
): Promise<void> {
  const { error } = await supabase
    .from('notes')
    .delete()
    .eq('id', noteId)
    .eq('user_id', userId);

  if (error) throw new Error(`Failed to delete note: ${error.message}`);
}
