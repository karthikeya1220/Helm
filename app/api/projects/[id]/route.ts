import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/supabase/server';
import { getProjectById, updateProject, archiveProject } from '@/lib/db/projects';

const updateProjectSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  color: z.string().optional(),
  target_date: z.string().optional(),
  status: z.enum(['active', 'archived', 'completed']).optional(),
});


export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const supabase = await createClient();
    const project = await getProjectById(supabase, user.id, id);
    if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    return NextResponse.json({ data: project });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: 'Failed to fetch project' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const supabase = await createClient();

    const existing = await getProjectById(supabase, user.id, id);
    if (!existing) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    if (existing.user_id !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
    }

    const project = await updateProject(supabase, user.id, id, parsed.data);
    return NextResponse.json({ data: project });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: 'Failed to update project' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const supabase = await createClient();

    const existing = await getProjectById(supabase, user.id, id);
    if (!existing) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    if (existing.user_id !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    // Soft delete — archive
    await archiveProject(supabase, user.id, id);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: 'Failed to archive project' }, { status: 500 });
  }
}
