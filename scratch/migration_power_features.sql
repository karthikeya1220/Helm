-- ==============================================================================
-- MIGRATION: Phase 3 Power Features (Subtasks, Time Tracking, Recurrence)
-- ==============================================================================

-- 1. Add Subtask support to existing Tasks table
ALTER TABLE tasks
ADD COLUMN parent_id uuid REFERENCES tasks(id) ON DELETE CASCADE;

CREATE INDEX idx_tasks_parent_id ON tasks(parent_id);

-- 2. Create Time Logs Table
CREATE TABLE time_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    duration_minutes integer NOT NULL,
    started_at timestamptz NOT NULL DEFAULT now(),
    ended_at timestamptz,
    notes text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_time_logs_user_id ON time_logs(user_id);
CREATE INDEX idx_time_logs_task_id ON time_logs(task_id);

-- Enable RLS for time_logs
ALTER TABLE time_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "time_logs_select" ON time_logs FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "time_logs_insert" ON time_logs FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "time_logs_update" ON time_logs FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "time_logs_delete" ON time_logs FOR DELETE USING (user_id = auth.uid());

CREATE TRIGGER set_time_logs_updated_at BEFORE UPDATE ON time_logs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. Create Recurrence Rules Table
CREATE TABLE recurrence_rules (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    frequency text NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
    interval integer NOT NULL DEFAULT 1,
    next_run_at timestamptz NOT NULL,
    last_run_at timestamptz,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_recurrence_rules_user_id ON recurrence_rules(user_id);
CREATE INDEX idx_recurrence_rules_next_run ON recurrence_rules(next_run_at);

-- Enable RLS for recurrence_rules
ALTER TABLE recurrence_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "recurrence_rules_select" ON recurrence_rules FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "recurrence_rules_insert" ON recurrence_rules FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "recurrence_rules_update" ON recurrence_rules FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "recurrence_rules_delete" ON recurrence_rules FOR DELETE USING (user_id = auth.uid());

CREATE TRIGGER set_recurrence_rules_updated_at BEFORE UPDATE ON recurrence_rules
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
