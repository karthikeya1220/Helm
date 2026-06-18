import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 1. Get Linear Integration Token
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('access_token')
      .eq('user_id', user.id)
      .eq('provider', 'linear')
      .single();

    if (integrationError || !integration) {
      return NextResponse.json({ error: 'Linear integration not found or invalid.' }, { status: 400 });
    }

    // 2. Fetch issues from Linear GraphQL API
    const query = `
      query {
        viewer {
          assignedIssues(filter: { state: { type: { neq: "completed" }, name: { neq: "Canceled" } } }) {
            nodes {
              id
              title
              description
              dueDate
              priority
              state {
                name
              }
            }
          }
        }
      }
    `;

    const linearRes = await fetch('https://api.linear.app/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': integration.access_token,
      },
      body: JSON.stringify({ query }),
    });

    if (!linearRes.ok) {
      throw new Error(`Linear API error: ${linearRes.statusText}`);
    }

    const linearData = await linearRes.json();
    if (linearData.errors) {
      throw new Error(linearData.errors[0].message);
    }

    const issues = linearData.data.viewer.assignedIssues.nodes;

    // 3. Map to Helm Tasks
    const tasksToUpsert = issues.map((issue: any) => {
      // Map Linear priority (0: none, 1: urgent, 2: high, 3: normal, 4: low)
      let priority_override = undefined;
      if (issue.priority === 1) priority_override = 5;
      else if (issue.priority === 2) priority_override = 4;
      else if (issue.priority === 3) priority_override = 3;
      else if (issue.priority === 4) priority_override = 2;

      // Map state to Helm status
      let status = 'todo';
      const stateName = issue.state.name.toLowerCase();
      if (stateName.includes('progress') || stateName.includes('started')) status = 'in_progress';
      if (stateName.includes('done') || stateName.includes('completed')) status = 'done';
      if (stateName.includes('canceled')) status = 'cancelled';

      return {
        user_id: user.id,
        title: issue.title,
        description: issue.description || '',
        status,
        due_date: issue.dueDate,
        priority_override,
        external_id: issue.id,
        external_source: 'linear',
        tags: ['Linear'],
        updated_at: new Date().toISOString(),
      };
    });

    if (tasksToUpsert.length === 0) {
      return NextResponse.json({ message: 'No active issues found', count: 0 });
    }

    // 4. Upsert into Supabase
    // We upsert based on (user_id, external_source, external_id) if we had a unique constraint.
    // However, we don't have a unique constraint on external_id yet. 
    // Wait, the DB schema we defined doesn't have a UNIQUE constraint on external_id.
    // Let's do it manually: fetch existing, update, insert rest.
    
    const { data: existingTasks } = await supabase
      .from('tasks')
      .select('id, external_id')
      .eq('user_id', user.id)
      .eq('external_source', 'linear');

    const existingMap = new Map((existingTasks || []).map(t => [t.external_id, t.id]));

    let upsertedCount = 0;
    for (const t of tasksToUpsert) {
      const existingId = existingMap.get(t.external_id);
      if (existingId) {
        // Update
        await supabase.from('tasks').update({
          title: t.title,
          description: t.description,
          status: t.status,
          due_date: t.due_date,
          priority_override: t.priority_override,
          updated_at: t.updated_at
        }).eq('id', existingId);
      } else {
        // Insert
        await supabase.from('tasks').insert(t);
      }
      upsertedCount++;
    }

    return NextResponse.json({ success: true, count: upsertedCount });
  } catch (error: any) {
    console.error('Linear sync error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
