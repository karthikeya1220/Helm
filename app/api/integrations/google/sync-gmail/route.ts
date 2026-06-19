import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getModel } from '@/lib/llm/client';
import { extractJson } from '@/lib/llm/parsers';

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

    const getMessages = async (token: string) => {
      // Get recent unread emails (max 5 to save context window and time)
      const listRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages?q=is:unread&maxResults=5', {
        headers: { Authorization: `Bearer ${token}` }
      });
      return listRes;
    };

    let listRes = await getMessages(accessToken);

    // Refresh token if needed
    if (listRes.status === 401 && integration.refresh_token) {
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
        await supabase.from('integrations').update({
          access_token: accessToken,
          updated_at: new Date().toISOString()
        }).eq('id', integration.id);
        listRes = await getMessages(accessToken);
      } else {
        return NextResponse.json({ error: 'Failed to refresh Google token.' }, { status: 401 });
      }
    }

    if (!listRes.ok) {
      const errorText = await listRes.text();
      throw new Error(`Gmail API error: ${errorText}`);
    }

    const listData = await listRes.json();
    const messages = (listData.messages || []) as { id: string, threadId: string }[];
    if (messages.length === 0) {
      return NextResponse.json({ message: 'No unread emails found', count: 0 });
    }

    // Fetch full email content
    const emailContents = [];
    for (const msg of messages) {
      const msgRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (msgRes.ok) {
        const msgData = await msgRes.json();
        const subjectHeader = msgData.payload.headers.find((h: Record<string, unknown>) => h.name === 'Subject');
        const fromHeader = msgData.payload.headers.find((h: Record<string, unknown>) => h.name === 'From');
        
        let bodyText = msgData.snippet || '';
        
        // Try to decode actual body if snippet isn't enough (base64url decoded)
        // Simplistic decode of plain text part:
        const findPlainText = (parts: Record<string, any>[]): string => {
          for (const p of parts) {
            if (p.mimeType === 'text/plain' && p.body?.data) {
              return Buffer.from(p.body.data, 'base64url').toString('utf8');
            }
            if (p.parts) {
              const res = findPlainText(p.parts);
              if (res) return res;
            }
          }
          return '';
        };

        if (msgData.payload.parts) {
          const text = findPlainText(msgData.payload.parts);
          if (text) bodyText = text;
        } else if (msgData.payload.body?.data) {
          bodyText = Buffer.from(msgData.payload.body.data, 'base64url').toString('utf8');
        }

        emailContents.push({
          id: msg.id,
          subject: subjectHeader?.value || 'No Subject',
          from: fromHeader?.value || 'Unknown',
          body: bodyText.slice(0, 1000) // truncate to save context window
        });
      }
    }

    // 2. Pass to AI for extraction
    const model = getModel();
    const prompt = `
      You are an AI Chief of Staff. Read the following emails and extract any actionable commitments or tasks that the user needs to do.
      If there are no tasks in an email, ignore it.
      Return ONLY a JSON object in this format: { "tasks": [{ "title": "concise action item", "description": "brief context including who sent it", "due_date": "YYYY-MM-DD or null", "effort": "S", "M", or "L" }] }
      Do not include any other text besides the JSON.

      Emails:
      ${JSON.stringify(emailContents, null, 2)}
    `;

    const modelResponse = await model.generateContent(prompt);
    const parsedData = extractJson(modelResponse) as { tasks?: Record<string, unknown>[] } || {};
    const extractedTasks = parsedData.tasks || [];

    if (extractedTasks.length === 0) {
      return NextResponse.json({ message: 'No tasks extracted from recent emails', count: 0 });
    }

    // 3. Upsert into Supabase
    const tasksToInsert = extractedTasks.map(t => ({
      user_id: user.id,
      title: `📧 ${t.title}`,
      description: t.description,
      status: 'todo',
      due_date: t.due_date || null,
      effort: t.effort || 'M',
      external_source: 'gmail',
      tags: ['Email'],
      updated_at: new Date().toISOString()
    }));

    // We don't have a reliable external_id per task since one email could yield 2 tasks.
    // So we'll just insert them as drafts.
    const { data: inserted, error: insertError } = await supabase
      .from('tasks')
      .insert(tasksToInsert)
      .select();

    if (insertError) throw new Error(insertError.message);

    return NextResponse.json({ success: true, count: inserted.length });

  } catch (error: unknown) {
    console.error('Gmail sync error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}
