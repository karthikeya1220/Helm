import type { TaskContext, BriefingContext, WeeklyContext } from '@/types';

// ── Priority Scoring Prompt ────────────────────────────────────
export function buildScoringPrompt(tasks: TaskContext[]): string {
  const today = new Date().toISOString().split('T')[0];

  return `You are a productivity AI. Score these tasks by priority (0-100). Today is ${today}.

SCORING RUBRIC:
- Overdue tasks: 80-100 base
- Due within 24h: 70-90 base  
- Due within 3 days: 55-75 base
- Due within 7 days: 40-60 base
- Due within 14 days: 25-45 base
- No due date: 10-30 base

ADJUSTMENTS:
- Increase: effort=S (small, easier to complete), priority_override 4-5, project with near deadline
- Decrease: effort=L (large, harder), priority_override 1-2, no project linked

TASKS:
${JSON.stringify(tasks, null, 2)}

Return ONLY a valid JSON array. No prose, no markdown, no explanation.
Format: [{"task_id":"uuid","score":85,"reasoning":"Due in 2 days, small effort"}]
Higher score = do this sooner. 100 = drop everything.`;
}

// ── Daily Briefing Prompt ──────────────────────────────────────
export function buildBriefingPrompt(context: BriefingContext): string {
  return `You are an AI Chief of Staff briefing a busy professional. Today is ${context.today}.

Generate a daily briefing in structured markdown. Be direct, professional, and concise.
No filler phrases. Facts and actions only. Tone: like a chief of staff briefing an executive.

CONTEXT:
${JSON.stringify(context, null, 2)}

Generate the briefing with ONLY these sections (omit any section with no relevant data):

## Yesterday's Wins
(List completed tasks briefly, positive tone)

## Today's Top Priorities
(List top 5 tasks with 1-sentence reasoning each, ranked by urgency)

## Context-Aware Schedule
(Look at the user's tasks tagged with 'Meeting' (these are hard calendar events). Identify the open time gaps between these meetings today. Suggest which specific tasks they should tackle in those gaps, mapping small effort 'S' tasks to short gaps, and large effort 'L' tasks to deep-work blocks)

## Overdue — Act Now
(Only if there are overdue tasks. Direct, no fluff)

## Deadlines This Week
(Upcoming deadlines in next 7 days)

## Risk Alerts
(Only if projects are at risk. Name the risk and suggest one specific action)

## Focus Recommendation
(1-2 sentences: THE single most important thing to do first today)

Output only the markdown. No JSON wrapper.`;
}

// ── Weekly Review Prompt ───────────────────────────────────────
export function buildWeeklyReviewPrompt(context: WeeklyContext): string {
  return `You are an AI Chief of Staff generating a weekly review.
Week: ${context.week_start} to ${context.week_end}

CONTEXT:
${JSON.stringify(context, null, 2)}

Generate a weekly review in structured markdown. Be honest, direct, and actionable.

## Completed This Week
(List what was accomplished)

## Slipped / Missed
(Tasks that were due but not completed — be direct about the gap)

## Project Status
(Summary of each project's health this week)

## Next Week Preview
(Top priorities and focus areas for the coming week)

## Retrospective Note
(1-2 sentences of honest reflection on the week)

Output only the markdown. No JSON wrapper.`;
}
