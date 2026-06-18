import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/supabase/server';
import { getProjects, createProject } from '@/lib/db/projects';

const createProjectSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().optional(),
  color: z.string().optional(),
  target_date: z.string().optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const includeArchived = searchParams.get('archived') === 'true';
    const projects = await getProjects(supabase, user.id, includeArchived);
    return NextResponse.json({ data: projects });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[GET /api/projects]', err);
    return NextResponse.json({ error: 'Failed to fetch projects' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createProjectSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
    }

    const supabase = await createClient();
    const project = await createProject(supabase, user.id, parsed.data);
    return NextResponse.json({ data: project }, { status: 201 });
  } catch (err: any) {
    if (err instanceof Response) return err;
    console.error('[POST /api/projects]', err);
    return NextResponse.json({ error: 'Failed to create project' }, { status: 500 });
  }
}
