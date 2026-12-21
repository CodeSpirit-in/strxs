export type TaskStatus = "upcoming" | "in_progress" | "completed" | "missed" | "skipped";
export type TaskPriority = "low" | "medium" | "high";
export type RecurrenceType = "daily" | "weekdays" | "weekends" | "weekly" | "custom" | "once";
export type CategoryGroupType = "discipline" | "learning" | "fitness" | "meditation" | "personal" | "custom";
export type SessionType = "study" | "dsa" | "meditation" | "exercise" | "focus";
export type SessionStatus = "running" | "paused" | "completed" | "abandoned";
export type DifficultyLevel = "easy" | "medium" | "hard";
export type DsaStatus = "attempted" | "solved" | "revisit";
export type CommitmentStatus = "committed" | "partial" | "missed";
export type FinanceType = "expense" | "income";
export type PaymentMethod = "upi" | "cash" | "card" | "bank" | "other";
export type RecurringFrequency = "weekly" | "monthly" | "yearly";
export type PlanMode = "preset" | "custom" | "blank";
export type StreakRuleMode = "completion_percent" | "critical_tasks" | "both";
export type StreakBreakAction = "notify" | "prompt_restart" | "streak_only";

export interface JournalQuestion {
  id: string;
  label: string;
  placeholder?: string;
  required?: boolean;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  timezone: string;
  currency: string;
  currency_symbol: string;
  onboarding_completed: boolean;
  wake_time: string;
  phone_free_until: string;
  sleep_time: string;
  pre_sleep_phone_cutoff: string;
  breakfast_time: string;
  lunch_time: string;
  dinner_time: string;
  min_meal_gap_minutes: number;
  daily_fullstack_minutes: number;
  daily_tech_minutes: number;
  daily_dsa_concept_minutes: number;
  daily_dsa_practice_minutes: number;
  daily_meditation_morning_minutes: number;
  daily_meditation_night_minutes: number;
  daily_exercise_minutes: number;
  default_monthly_budget: number;
  private_commitment_title: string;
  private_commitment_note: string | null;
  plan_mode: PlanMode;
  custom_journal_questions: JournalQuestion[];
  streak_rule_mode: StreakRuleMode;
  streak_threshold_percent: number;
  streak_break_action: StreakBreakAction;
  created_at: string;
  updated_at: string;
}

export interface Challenge {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string;
  duration_days: number;
  status: "active" | "completed" | "paused" | "archived" | "restarted";
  is_active: boolean;
  restarted_from_id: string | null;
  restart_reason: string | null;
  streak_rule_mode: StreakRuleMode;
  streak_threshold_percent: number;
  streak_break_action: StreakBreakAction;
  created_at: string;
  updated_at: string;
}

export interface TaskCategory {
  id: string;
  user_id: string;
  code: string;
  name: string;
  group_type: CategoryGroupType;
  description: string | null;
  icon: string;
  color_token: string;
  daily_target_minutes: number;
  sort_order: number;
  is_private: boolean;
  is_system: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  challenge_id: string | null;
  category_id: string | null;
  task_code: string | null;
  title: string;
  description: string | null;
  start_time: string | null;
  end_time: string | null;
  target_duration_minutes: number;
  recurrence_type: RecurrenceType;
  recurrence_days: number[];
  effective_from: string;
  effective_until: string | null;
  once_date: string | null;
  reminder_enabled: boolean;
  reminder_minutes_before: number;
  reminder_time: string | null;
  priority: TaskPriority;
  is_private: boolean;
  is_active: boolean;
  is_paused: boolean;
  is_streak_critical: boolean;
  streak_critical_note: string | null;
  sort_order: number;
  metadata: Record<string, unknown>;
  retired_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskOccurrence {
  id: string;
  user_id: string;
  challenge_id: string | null;
  task_id: string | null;
  category_id: string | null;
  task_date: string;
  title_snapshot: string;
  description_snapshot: string | null;
  category_code_snapshot: string | null;
  category_group_snapshot: string | null;
  priority_snapshot: TaskPriority;
  scheduled_start_time: string | null;
  scheduled_end_time: string | null;
  target_duration_minutes: number;
  is_private: boolean;
  is_streak_critical_snapshot: boolean;
  status: TaskStatus;
  completed_at: string | null;
  actual_duration_minutes: number | null;
  actual_time_value: string | null;
  phone_free_maintained: boolean | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TaskCompletionLog {
  id: string;
  user_id: string;
  task_id: string | null;
  occurrence_id: string | null;
  task_date: string;
  previous_status: string | null;
  new_status: TaskStatus;
  note: string | null;
  source: "manual" | "timer" | "notification" | "review" | "system";
  actual_duration_minutes: number | null;
  changed_at: string;
}

export interface FocusSession {
  id: string;
  user_id: string;
  challenge_id: string | null;
  task_id: string | null;
  occurrence_id: string | null;
  category_id: string | null;
  client_session_key: string;
  title: string;
  session_type: SessionType;
  session_date: string;
  target_seconds: number;
  accumulated_seconds: number;
  started_at: string;
  last_resumed_at: string | null;
  paused_at: string | null;
  ended_at: string | null;
  status: SessionStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface LearningLog {
  id: string;
  user_id: string;
  challenge_id: string | null;
  category_id: string | null;
  task_id: string | null;
  focus_session_id: string | null;
  log_date: string;
  track_code: string;
  topic: string;
  subtopic: string | null;
  concepts_studied: string | null;
  difficulty: "beginner" | "easy" | "medium" | "hard" | "advanced" | null;
  resources: string[];
  duration_minutes: number;
  session_slot: "morning" | "afternoon" | "evening" | "night" | "general" | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DsaProblem {
  id: string;
  user_id: string;
  challenge_id: string | null;
  solved_date: string;
  problem_name: string;
  platform: string;
  topic: string;
  difficulty: DifficultyLevel;
  status: DsaStatus;
  problem_url: string | null;
  time_spent_minutes: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  challenge_id: string | null;
  entry_date: string;
  achieved: string;
  failed_to_complete: string;
  learned: string;
  distracted_by: string;
  improve_tomorrow: string;
  mood_rating: number | null;
  energy_rating: number | null;
  extra_notes: string | null;
  custom_answers: Record<string, string>;
  is_private: boolean;
  created_at: string;
  updated_at: string;
}

export interface DailyReview {
  id: string;
  user_id: string;
  challenge_id: string | null;
  review_type: "daily" | "weekly";
  period_start: string;
  period_end: string;
  commitment_status: CommitmentStatus;
  total_tasks: number;
  completed_tasks: number;
  missed_tasks: number;
  skipped_tasks: number;
  completion_rate: number;
  learning_minutes: number;
  dsa_solved_count: number;
  meditation_minutes: number;
  exercise_minutes: number;
  sleep_goal_met: boolean | null;
  phone_free_met: boolean | null;
  reflection: string | null;
  accountability_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreferences {
  id: string;
  user_id: string;
  browser_enabled: boolean;
  push_enabled: boolean;
  in_app_enabled: boolean;
  sound_enabled: boolean;
  wake_reminder: boolean;
  learning_reminder: boolean;
  dsa_reminder: boolean;
  meal_reminders: boolean;
  exercise_reminder: boolean;
  meditation_reminder: boolean;
  sleep_reminder: boolean;
  journal_reminder: boolean;
  journal_reminder_time: string;
  finance_budget_alerts: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  default_snooze_minutes: number;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface PushSubscriptionRecord {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  device_label: string | null;
  is_active: boolean;
  last_success_at: string | null;
  last_error: string | null;
  failure_count: number;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  task_id: string | null;
  occurrence_id: string | null;
  type: "task_reminder" | "snoozed" | "journal" | "weekly_review" | "finance_budget" | "challenge" | "system";
  title: string;
  body: string;
  action_url: string | null;
  scheduled_for: string;
  snoozed_until: string | null;
  delivered_at: string | null;
  read_at: string | null;
  status: "scheduled" | "sent" | "delivered" | "read" | "snoozed" | "completed" | "dismissed" | "failed";
  dedupe_key: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface FinanceCategory {
  id: string;
  user_id: string;
  name: string;
  type: FinanceType;
  icon: string;
  monthly_limit: number;
  sort_order: number;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FinanceAccount {
  id: string;
  user_id: string;
  name: string;
  account_type: "cash" | "upi" | "bank" | "card" | "wallet" | "savings";
  opening_balance: number;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FinanceRecurring {
  id: string;
  user_id: string;
  category_id: string | null;
  account_id: string | null;
  type: FinanceType;
  title: string;
  amount: number;
  payment_method: PaymentMethod;
  frequency: RecurringFrequency;
  day_of_month: number;
  next_due_date: string;
  last_logged_date: string | null;
  auto_remind: boolean;
  is_active: boolean;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinanceTransaction {
  id: string;
  user_id: string;
  category_id: string | null;
  account_id: string | null;
  recurring_id: string | null;
  type: FinanceType;
  amount: number;
  title: string;
  payment_method: PaymentMethod;
  transaction_date: string;
  tags: string[];
  note: string | null;
  is_recurring_instance: boolean;
  created_at: string;
  updated_at: string;
}

export interface FinanceBudget {
  id: string;
  user_id: string;
  month_key: string;
  category_id: string | null;
  budget_amount: number;
  alert_threshold_percent: number;
  created_at: string;
  updated_at: string;
}
