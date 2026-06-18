import type { SupabaseClient } from '@supabase/supabase-js';
import type { TaskContext, ScoreResult } from '@/types';
import { getModel } from '@/lib/gemini/client';
import { buildScoringPrompt } from '@/lib/gemini/prompts';
import { parseScoringResponse, extractText } from '@/lib/gemini/parsers';
import { getTasksForScoring } from '@/lib/db/tasks';

export async function scoreTasks(
  userId: string,
  supabase: SupabaseClient
): Promise<{ updated: number }> {
  const tasks = await getTasksForScoring(supabase, userId);
  if (tasks.length === 0) return { updated: 0 };

  const prompt = buildScoringPrompt(tasks);

  let scores: ScoreResult[] = [];
  try {
    const model = getModel();
    const result = await model.generateContent(prompt);
    const text = extractText(result.response);
    scores = parseScoringResponse(text);
  } catch (err) {
    console.error('[scoreTasks] Gemini call failed:', err);
    return { updated: 0 };
  }

  if (scores.length === 0) return { updated: 0 };

  // Batch update ai_score and ai_reasoning
  let updated = 0;
  await Promise.allSettled(
    scores.map(async ({ task_id, score, reasoning }) => {
      const { error } = await supabase
        .from('tasks')
        .update({
          ai_score: Math.max(0, Math.min(100, Math.round(score))),
          ai_reasoning: reasoning,
          ai_score_computed_at: new Date().toISOString(),
        })
        .eq('id', task_id)
        .eq('user_id', userId);

      if (!error) updated++;
    })
  );

  return { updated };
}
