// ============================================================
// Helm — AI Chief of Staff
// Shared TypeScript Interfaces (matches database-schema.md)
// ============================================================

// ── Profiles ──────────────────────────────────────────────────
export interface Profile {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  timezone: string;
  briefing_last_generated_at?: string;
  created_at: string;
  updated_at: string;
}

// ── Projects ──────────────────────────────────────────────────
export interface Project {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  status: 'active' | 'archived' | 'completed';
  color: string;
  target_date?: string;
  risk_level: 'none' | 'at_risk' | 'stalled' | 'overdue';
  risk_computed_at?: string;
  last_activity_at: string;
  created_at: string;
  updated_at: string;
  // Computed fields (returned by API)
  task_count?: number;
  completion_pct?: number;
}

// ── Tasks ─────────────────────────────────────────────────────
export interface Task {
  id: string;
  user_id: string;
  project_id?: string;
  parent_id?: string; // Phase 3: Subtasks
  title: string;
  description?: string;
  status: 'todo' | 'in_progress' | 'done' | 'cancelled';
  priority_override?: number; // 1–5
  effort?: 'S' | 'M' | 'L';
  due_date?: string;
  completed_at?: string;
  ai_score?: number; // 0–100
  ai_score_computed_at?: string;
  ai_reasoning?: string;
  sort_order?: number;
  external_id?: string;
  external_source?: string;
  tags: string[];
  created_at: string;
  updated_at: string;
  // Joined fields
  project?: Pick<Project, 'id' | 'name' | 'color'>;
}

export interface TimeLog {
  id: string;
  user_id: string;
  task_id: string;
  duration_minutes: number;
  started_at: string;
  ended_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface RecurrenceRule {
  id: string;
  user_id: string;
  task_id: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  next_run_at: string;
  last_run_at?: string;
  created_at: string;
  updated_at: string;
}

// ── Notes ─────────────────────────────────────────────────────
export interface Note {
  id: string;
  user_id: string;
  project_id?: string;
  task_id?: string;
  title: string;
  content?: string;
  tags: string[];
  created_at: string;
  updated_at: string;
  // Joined fields
  project?: Pick<Project, 'id' | 'name' | 'color'>;
  task?: Pick<Task, 'id' | 'title'>;
}

// ── Integrations ──────────────────────────────────────────────
export interface Integration {
  id: string;
  user_id: string;
  provider: 'linear' | 'google_calendar' | string;
  access_token: string;
  refresh_token?: string;
  external_user_id?: string;
  status: 'active' | 'error' | 'disconnected';
  created_at: string;
  updated_at: string;
}

// ── Daily Briefings ───────────────────────────────────────────
export interface DailyBriefing {
  id: string;
  user_id: string;
  briefing_date: string;
  content: string;
  metadata?: {
    tasks_analyzed?: number;
    projects_analyzed?: number;
    generation_ms?: number;
  };
  generated_at: string;
  regeneration_count: number;
}

// ── Weekly Reviews ────────────────────────────────────────────
export interface WeeklyReview {
  id: string;
  user_id: string;
  week_start: string;
  content: string;
  metadata?: {
    tasks_completed?: number;
    tasks_slipped?: number;
    projects_reviewed?: number;
  };
  generated_at: string;
}

// ── Computed Types ────────────────────────────────────────────

/** Aggregated deadline item (tasks + projects combined) */
export interface DeadlineItem {
  id: string;
  type: 'task' | 'project';
  title: string;
  date: string;
  status: string;
  overdue: boolean;
  days_until: number;
}

// ── AI Context Types ──────────────────────────────────────────

/** Serialized task data for AI scoring prompts */
export interface TaskContext {
  task_id: string;
  title: string;
  status: string;
  effort?: string;
  due_date?: string;
  priority_override?: number;
  project_deadline?: string;
  created_at: string;
  ai_score?: number;
}

/** Full context passed to the daily briefing prompt */
export interface BriefingContext {
  today: string;
  topTasks: TaskContext[];
  overdueTasks: TaskContext[];
  upcomingDeadlines: DeadlineItem[];
  completedYesterday: TaskContext[];
  projectsAtRisk: Array<{
    name: string;
    risk_level: string;
    target_date?: string;
  }>;
}

/** Full context passed to the weekly review prompt */
export interface WeeklyContext {
  week_start: string;
  week_end: string;
  tasksCompleted: TaskContext[];
  tasksSlipped: TaskContext[];
  projectDeltas: Array<{
    name: string;
    completion_pct: number;
    risk_level: string;
  }>;
}

// ── API Input Types ────────────────────────────────────────────

export interface CreateTaskInput {
  title: string;
  description?: string;
  project_id?: string;
  due_date?: string;
  effort?: 'S' | 'M' | 'L';
  priority_override?: number;
  tags?: string[];
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  project_id?: string;
  due_date?: string;
  effort?: 'S' | 'M' | 'L';
  priority_override?: number;
  status?: Task['status'];
  tags?: string[];
  sort_order?: number;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  color?: string;
  target_date?: string;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  color?: string;
  target_date?: string;
  status?: Project['status'];
}

export interface CreateNoteInput {
  title: string;
  content?: string;
  project_id?: string;
  task_id?: string;
  tags?: string[];
}

export interface UpdateNoteInput {
  title?: string;
  content?: string;
  project_id?: string;
  task_id?: string;
  tags?: string[];
}

// ── AI Score Result ────────────────────────────────────────────
export interface ScoreResult {
  task_id: string;
  score: number;
  reasoning: string;
}
