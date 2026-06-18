import { NextResponse } from 'next/server';
import { createClient, requireUser } from '@/lib/supabase/server';

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await createClient();

    let { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, avatar_url, timezone')
      .eq('id', user.id)
      .maybeSingle();

    if (error) throw new Error(`Failed to fetch profile: ${error.message}`);
    
    if (!data) {
      const { data: newProfile, error: insertError } = await supabase
        .from('profiles')
        .insert({
          id: user.id,
          email: user.email,
          full_name: '',
          timezone: 'UTC'
        })
        .select()
        .single();
        
      if (insertError) throw new Error(`Failed to create profile: ${insertError.message}`);
      data = newProfile;
    }
    
    return NextResponse.json({ data });
  } catch (err: unknown) {
    if (err instanceof Response) return err;
    console.error('[GET /api/profile]', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed to fetch profile' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await createClient();
    const body = await request.json();

    const { full_name, timezone, avatar_url } = body;

    const { data, error } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        email: user.email,
        full_name,
        timezone,
        avatar_url,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' })
      .select()
      .single();

    if (error) throw new Error(`Failed to update profile: ${error.message}`);
    
    return NextResponse.json({ data });
  } catch (err: unknown) {
    if (err instanceof Response) return err;
    console.error('[PUT /api/profile]', err);
    return NextResponse.json({ error: (err as Error).message || 'Failed to update profile' }, { status: 500 });
  }
}
