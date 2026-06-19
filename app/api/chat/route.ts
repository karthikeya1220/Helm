import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getModel } from '@/lib/llm/client';
import { z } from 'zod';

const chatSchema = z.object({
  messages: z.array(z.object({
    role: z.string(),
    content: z.string()
  }))
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { messages } = chatSchema.parse(body);

    // Fetch user context
    const { data: tasks } = await supabase
      .from('tasks')
      .select('id, title, status, due_date, effort, priority_override')
      .eq('user_id', user.id)
      .neq('status', 'done')
      .order('created_at', { ascending: false })
      .limit(20);

    const systemPrompt = `You are Helm AI, an intelligent Chief of Staff built into the user's task management app.
Your job is to be helpful, concise, and highly effective.

Here is the user's current active task list (Top 20):
${JSON.stringify(tasks, null, 2)}

Answer the user's questions or help them organize their work. If they ask about their tasks, use the context provided above. Keep responses relatively brief and formatted in Markdown.`;

    const model = getModel();
    const fullMessages = [
      { role: 'system', content: systemPrompt },
      ...messages
    ];

    const result = await model.chat(fullMessages);

    return NextResponse.json({ 
      role: 'assistant', 
      content: result.message.content 
    });
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
