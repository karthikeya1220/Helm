import { getModel } from '@/lib/llm/client';
import { extractJson } from '@/lib/llm/parsers';

export interface ExtractedTask {
  title: string;
  description: string;
  effort?: 'S' | 'M' | 'L';
  priority_override?: number;
}

export async function extractTasksFromNote(noteContent: string): Promise<ExtractedTask[]> {
  const prompt = `You are an AI assistant. Read the following meeting notes or document and extract all actionable tasks.

NOTE CONTENT:
${noteContent}

INSTRUCTIONS:
1. Identify all distinct action items, to-dos, or tasks.
2. For each task, provide a concise \`title\`.
3. Provide a brief \`description\` (context from the notes).
4. Estimate the \`effort\` as "S" (small), "M" (medium), or "L" (large).
5. Give a \`priority_override\` from 1 to 5 (1 is lowest, 5 is highest) based on urgency. If not mentioned, use 3.

Return ONLY a valid JSON array of objects. Format:
[
  {
    "title": "Email client about proposal",
    "description": "Send the Q3 proposal to John Doe by EOD.",
    "effort": "S",
    "priority_override": 4
  }
]

No markdown, no prose, just the JSON array.`;

  try {
    const model = getModel();
    const result = await model.generateContent(prompt);
    const parsed = extractJson(result.response);
    if (Array.isArray(parsed)) {
      return parsed as ExtractedTask[];
    }
    return [];
  } catch (err) {
    console.error('[extractTasksFromNote] Failed:', err);
    throw new Error('Failed to extract tasks');
  }
}
