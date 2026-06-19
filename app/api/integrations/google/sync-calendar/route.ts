import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 1. Get Google Integration
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('*')
      .eq('user_id', user.id)
      .eq('provider', 'google')
      .single();

    if (integrationError || !integration) {
      return NextResponse.json({ error: 'Google integration not found' }, { status: 400 });
    }

    let accessToken = integration.access_token;

    // 2. Fetch Calendar Events for the next 7 days
    const timeMin = new Date().toISOString();
    const timeMax = new Date();
    timeMax.setDate(timeMax.getDate() + 7);

    const fetchEvents = async (token: string) => {
      const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
      url.searchParams.append('timeMin', timeMin);
      url.searchParams.append('timeMax', timeMax.toISOString());
      url.searchParams.append('singleEvents', 'true');
      url.searchParams.append('orderBy', 'startTime');

      return await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${token}` }
      });
    };

    let calRes = await fetchEvents(accessToken);

    // Handle token expiry
    if (calRes.status === 401 && integration.refresh_token) {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID!,
          client_secret: process.env.GOOGLE_CLIENT_SECRET!,
          refresh_token: integration.refresh_token,
          grant_type: 'refresh_token',
        })
      });

      if (tokenRes.ok) {
        const tokens = await tokenRes.json();
        accessToken = tokens.access_token;
        
        // Save new access token
        await supabase.from('integrations').update({
          access_token: accessToken,
          updated_at: new Date().toISOString()
        }).eq('id', integration.id);

        // Retry calendar fetch
        calRes = await fetchEvents(accessToken);
      } else {
        return NextResponse.json({ error: 'Failed to refresh Google token. Please reconnect.' }, { status: 401 });
      }
    }

    if (!calRes.ok) {
      const errorText = await calRes.text();
      throw new Error(`Google Calendar API error: ${errorText}`);
    }

    const data = await calRes.json();
    const events = data.items || [];

    // 3. Map events to Helm Tasks
    const tasksToUpsert = events.map((event: Record<string, unknown>) => {
      const e = event as { start?: { dateTime?: string, date?: string }, end?: { dateTime?: string, date?: string }, summary?: string, htmlLink?: string, id?: string };
      const startTime = e.start?.dateTime || e.start?.date || new Date().toISOString();
      const endTime = e.end?.dateTime || e.end?.date || new Date().toISOString();
      
      // We will map events as tasks with the 'Meeting' tag and external source 'google_calendar'
      return {
        user_id: user.id,
        title: `🗓 ${event.summary}`,
        description: `Link: ${event.htmlLink}\nStart: ${new Date(startTime).toLocaleString()}\nEnd: ${new Date(endTime).toLocaleString()}`,
        status: 'todo',
        due_date: startTime.split('T')[0], // Extract just the YYYY-MM-DD
        priority_override: 3, // Meetings are usually normal priority but hard-scheduled
        external_id: event.id,
        external_source: 'google_calendar',
        tags: ['Meeting'],
        updated_at: new Date().toISOString(),
      };
    });

    if (tasksToUpsert.length === 0) {
      return NextResponse.json({ message: 'No upcoming events found', count: 0 });
    }

    // 4. Upsert into Supabase
    const { data: existingTasks } = await supabase
      .from('tasks')
      .select('id, external_id')
      .eq('user_id', user.id)
      .eq('external_source', 'google_calendar');

    const existingMap = new Map((existingTasks || []).map((t: { id: string, external_id: string }) => [t.external_id, t.id]));

    let upsertedCount = 0;
    for (const t of tasksToUpsert) {
      const existingId = existingMap.get(t.external_id);
      if (existingId) {
        await supabase.from('tasks').update({
          title: t.title,
          description: t.description,
          due_date: t.due_date,
          updated_at: t.updated_at
        }).eq('id', existingId);
      } else {
        await supabase.from('tasks').insert(t);
      }
      upsertedCount++;
    }

    return NextResponse.json({ success: true, count: upsertedCount });

  } catch (error: unknown) {
    console.error('Calendar sync error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}
