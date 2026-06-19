import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getModel } from '@/lib/llm/client';
import { extractJson } from '@/lib/llm/parsers';

// Simple Slack Event handling
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // 1. URL Verification Challenge
    if (body.type === 'url_verification') {
      return NextResponse.json({ challenge: body.challenge });
    }

    // 2. Handle app_mention events
    if (body.type === 'event_callback' && body.event?.type === 'app_mention') {
      const event = body.event;
      const text = event.text; // Text of the message
      
      // We need to map the Slack user to a Helm user.
      // For MVP, we will attempt to find a user who has stored their Slack user ID in their profile,
      // or we just fallback to grabbing the first user in the DB (for single-user local MVP).
      const supabase = createServiceClient();
      
      const { data: users } = await supabase
        .from('profiles')
        .select('id')
        .limit(1);

      if (!users || users.length === 0) {
        return NextResponse.json({ success: true, message: 'No users in database' });
      }

      const userId = users[0].id; // Fallback to first user for MVP

      // Ask AI to extract tasks from the slack message
      const prompt = `You are an AI assistant monitoring a Slack channel.
You were mentioned in a message. Extract any actionable tasks from this message.

SLACK MESSAGE:
${text}

Return ONLY a valid JSON object matching this schema:
{
  "tasks": [
    {
      "title": "Task title",
      "description": "Optional context from message",
      "effort": "S" | "M" | "L",
      "due_date": "YYYY-MM-DD" (if mentioned, otherwise null)
    }
  ]
}`;

      const model = getModel();
      const result = await model.generateContent(prompt);
      const parsedData = extractJson(result.response) as { tasks?: Record<string, unknown>[] } || {};
      const extractedTasks = parsedData.tasks || [];

      if (extractedTasks.length > 0) {
        const tasksToInsert = extractedTasks.map(t => ({
          user_id: userId,
          title: `💬 ${t.title}`,
          description: `From Slack: ${t.description || text}`,
          status: 'todo',
          due_date: t.due_date || null,
          effort: t.effort || 'M',
          external_source: 'slack',
          tags: ['Slack'],
          updated_at: new Date().toISOString()
        }));

        await supabase.from('tasks').insert(tasksToInsert);
        
        // Fire and forget scoring
        const url = new URL(request.url);
        fetch(`${url.origin}/api/ai/score-tasks`, { method: 'POST' }).catch(() => {});
      }

      // Return 200 OK immediately to Slack so it doesn't retry
      return NextResponse.json({ success: true });
    }

    // Ignore other events
    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Slack Event Error:', error);
    // Always return 200 to Slack to prevent retries on our end
    return NextResponse.json({ success: true, error: 'Internal Error' });
  }
}
