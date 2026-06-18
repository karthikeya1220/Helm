import type { ScoreResult } from '@/types';

/**
 * Parse Gemini JSON response for scoring.
 * Handles wrapped markdown code blocks and malformed output.
 */
export function parseScoringResponse(raw: string): ScoreResult[] {
  try {
    // Strip markdown code block if present
    const clean = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(clean);
    if (!Array.isArray(parsed)) throw new Error('Expected array');
    return parsed.filter(
      (item: any) =>
        typeof item.task_id === 'string' &&
        typeof item.score === 'number' &&
        typeof item.reasoning === 'string'
    );
  } catch (err) {
    console.error('[parseScoringResponse] Failed to parse:', raw.slice(0, 200));
    return [];
  }
}

/**
 * Extract text from a Gemini response, handling all candidate structures.
 */
export function extractText(response: any): string {
  try {
    return response.text();
  } catch {
    try {
      return response.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } catch {
      return '';
    }
  }
}
