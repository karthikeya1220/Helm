import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getModel } from '@/lib/llm/client';
import { extractJson } from '@/lib/llm/parsers';

export async function POST(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const token = url.searchParams.get('token');

    if (!token) {
      return NextResponse.json({ error: 'Missing token parameter' }, { status: 401 });
    }

    const supabase = createServiceClient();
    
    // In a production app, this would be a secure hashed api_key.
    // For this MVP, we use the user's UUID as the token.
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', token)
      .single();

    if (!profile) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    // Read arbitrary payload
    const payloadText = await request.text();

    const prompt = `You are a data extraction AI. You have received an arbitrary webhook payload from a third-party service.
Extract actionable tasks from this payload.

PAYLOAD:
${payloadText}

Return ONLY a valid JSON object matching this schema:
{
  "tasks": [
    {
      "title": "Task title",
      "description": "Optional details",
      "effort": "S" | "M" | "L" (estimate based on context),
      "due_date": "YYYY-MM-DD" (if mentioned, otherwise null)
    }
  ]
}`;

    const model = getModel();
    const result = await model.generateContent(prompt);
    const parsedData = extractJson(result.response) as { tasks?: Record<string, unknown>[] } || {};
    const extractedTasks = parsedData.tasks || [];

    if (extractedTasks.length === 0) {
      return NextResponse.json({ message: 'No tasks extracted from payload', count: 0 });
    }

    const tasksToInsert = extractedTasks.map(t => ({
      user_id: profile.id,
      title: `⚡ ${t.title}`,
      description: t.description,
      status: 'todo',
      due_date: t.due_date || null,
      effort: t.effort || 'M',
      external_source: 'webhook',
      tags: ['Webhook'],
      updated_at: new Date().toISOString()
    }));

    const { data: inserted, error: insertError } = await supabase
      .from('tasks')
      .insert(tasksToInsert)
      .select();

    if (insertError) {
      console.error('Webhook insert error:', insertError);
      return NextResponse.json({ error: 'Failed to insert tasks' }, { status: 500 });
    }

    // Fire and forget scoring
    fetch(`${url.origin}/api/ai/score-tasks`, { method: 'POST' }).catch(() => {});

    return NextResponse.json({ success: true, count: inserted.length, tasks: inserted });

  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
