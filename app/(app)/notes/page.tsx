'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, FileText, Loader2, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { Note } from '@/types';

function useNotes(q?: string) {
  return useQuery({
    queryKey: ['notes', { q }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      const res = await fetch(`/api/notes?${params}`);
      if (!res.ok) throw new Error('Failed to fetch notes');
      return (await res.json()).data as Note[];
    },
  });
}

export default function NotesPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [savingStatus, setSavingStatus] = useState<'saved' | 'saving' | 'idle'>('idle');
  const qc = useQueryClient();

  const { data: notes, isLoading } = useNotes(debouncedSearch || undefined);

  // Debounce search
  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    const timeout = setTimeout(() => setDebouncedSearch(value), 300);
    return () => clearTimeout(timeout);
  }, []);

  const createNote = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Untitled note', content: '' }),
      });
      if (!res.ok) throw new Error('Failed to create note');
      return (await res.json()).data as Note;
    },
    onSuccess: (note) => {
      qc.invalidateQueries({ queryKey: ['notes'] });
      setSelectedNote(note);
      setEditTitle(note.title);
      setEditContent(note.content ?? '');
    },
    onError: () => toast.error('Failed to create note'),
  });

  const saveNote = useCallback(async (id: string, title: string, content: string) => {
    setSavingStatus('saving');
    try {
      await fetch(`/api/notes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content }),
      });
      qc.invalidateQueries({ queryKey: ['notes'] });
      setSavingStatus('saved');
    } catch {
      toast.error('Failed to save note');
    }
  }, [qc]);

  function selectNote(note: Note) {
    setSelectedNote(note);
    setEditTitle(note.title);
    setEditContent(note.content ?? '');
    setSavingStatus('idle');
  }

  const extractTasks = useMutation({
    mutationFn: async (noteId: string) => {
      const res = await fetch('/api/ai/notes/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note_id: noteId }),
      });
      if (!res.ok) throw new Error('Failed to extract tasks');
      const json = await res.json();
      return json.data;
    },
    onSuccess: (data) => {
      if (data && data.length > 0) {
        toast.success(`Successfully extracted ${data.length} tasks!`);
      } else {
        toast.info('No actionable tasks found in this note.');
      }
    },
    onError: () => {
      toast.error('Failed to extract tasks. Please try again.');
    },
  });

  // Auto-save debounce
  const handleContentChange = (value: string) => {
    setEditContent(value);
    if (!selectedNote) return;
    setSavingStatus('saving');
    const timeout = setTimeout(() => saveNote(selectedNote.id, editTitle, value), 1000);
    return () => clearTimeout(timeout);
  };

  return (
    <div className="flex h-full">
      {/* Note list sidebar */}
      <div className="w-64 flex-shrink-0 border-r border-border flex flex-col">
        <div className="p-3 border-b border-border space-y-2">
          <Button
            size="sm"
            className="w-full"
            onClick={() => createNote.mutate()}
            disabled={createNote.isPending}
          >
            {createNote.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Plus className="w-4 h-4 mr-1" />}
            New note
          </Button>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search notes..."
              className="pl-8 h-8 text-sm"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {isLoading && [1, 2, 3].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}

          {!isLoading && (!notes || notes.length === 0) && (
            <div className="text-center py-8">
              <FileText className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">
                {debouncedSearch ? `No notes match "${debouncedSearch}"` : 'No notes yet'}
              </p>
            </div>
          )}

          {notes?.map((note) => (
            <button
              key={note.id}
              onClick={() => selectNote(note)}
              className={cn(
                'w-full text-left p-3 rounded-lg transition-colors',
                selectedNote?.id === note.id ? 'bg-accent' : 'hover:bg-accent/50'
              )}
            >
              <p className="text-sm font-medium truncate">{note.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {note.content ? note.content.slice(0, 60) : 'Empty note'}
              </p>
              <p className="text-xs text-muted-foreground mt-1 font-mono">
                {format(new Date(note.updated_at), 'MMM d')}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {!selectedNote ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">Select a note or create a new one</p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-8 py-4 border-b border-border">
              <Input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onBlur={() => selectedNote && saveNote(selectedNote.id, editTitle, editContent)}
                className="text-xl font-semibold border-none bg-transparent p-0 h-auto focus-visible:ring-0 focus-visible:ring-offset-0"
                placeholder="Untitled note"
              />
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => selectedNote && extractTasks.mutate(selectedNote.id)}
                  disabled={extractTasks.isPending || !editContent.trim()}
                  className="h-8 text-xs bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 hover:text-indigo-300 border-indigo-500/20"
                >
                  {extractTasks.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Extract Tasks
                </Button>
                <span className="text-xs text-muted-foreground font-mono min-w-[60px] text-right">
                  {savingStatus === 'saving' ? 'Saving...' : savingStatus === 'saved' ? 'Saved' : ''}
                </span>
              </div>
            </div>
            <Textarea
              value={editContent}
              onChange={(e) => handleContentChange(e.target.value)}
              placeholder="Start writing in markdown..."
              className="flex-1 resize-none border-none bg-transparent rounded-none px-8 py-6 text-sm leading-relaxed focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </>
        )}
      </div>
    </div>
  );
}
