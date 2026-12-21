import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthRegex = /^\d{4}-\d{2}$/;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Enter your name").max(80),
    email: z.string().trim().email("Enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const journalQuestionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  label: z.string().trim().min(2, "Question text is required").max(180),
  placeholder: z.string().trim().max(200).optional().default(""),
  required: z.boolean().optional().default(false),
});

export const streakRulesSchema = z.object({
  streak_rule_mode: z.enum(["completion_percent", "critical_tasks", "both"]),
  streak_threshold_percent: z.coerce.number().int().min(1).max(100),
  streak_break_action: z.enum(["notify", "prompt_restart", "streak_only"]),
  critical_task_ids: z.array(z.string().uuid()).optional(),
});

export const customPillarInputSchema = z.object({
  code: z.string().trim().min(1).max(16),
  name: z.string().trim().min(1).max(60),
  group_type: z.enum(["discipline", "learning", "fitness", "meditation", "personal", "custom"]),
  description: z.string().trim().max(300).optional().default(""),
  daily_target_minutes: z.coerce.number().int().min(0).max(720).default(0),
  start_time: z.string().regex(timeRegex).nullable().optional(),
  end_time: z.string().regex(timeRegex).nullable().optional(),
  is_private: z.boolean().default(false),
  is_streak_critical: z.boolean().default(false),
  create_default_task: z.boolean().default(true),
  enabled: z.boolean().default(true),
});

export const onboardingSchema = z.object({
  plan_mode: z.enum(["preset", "custom", "blank"]).default("custom"),
  full_name: z.string().trim().min(2, "Enter your full name").max(80),
  challenge_name: z.string().trim().min(2, "Enter a challenge name").max(100),
  start_date: z.string().regex(dateRegex, "Select a valid start date"),
  duration_days: z.coerce.number().int().min(7).max(365),
  timezone: z.string().min(2).max(64),
  currency: z.string().min(3).max(3),
  default_monthly_budget: z.coerce.number().min(0).max(10000000),
  wake_time: z.string().regex(timeRegex, "Invalid time"),
  phone_free_until: z.string().regex(timeRegex, "Invalid time"),
  sleep_time: z.string().regex(timeRegex, "Invalid time"),
  pre_sleep_phone_cutoff: z.string().regex(timeRegex, "Invalid time"),
  breakfast_time: z.string().regex(timeRegex, "Invalid time"),
  lunch_time: z.string().regex(timeRegex, "Invalid time"),
  dinner_time: z.string().regex(timeRegex, "Invalid time"),
  min_meal_gap_minutes: z.coerce.number().int().min(60).max(720),
  daily_fullstack_minutes: z.coerce.number().int().min(0).max(600),
  daily_tech_minutes: z.coerce.number().int().min(0).max(600),
  daily_dsa_concept_minutes: z.coerce.number().int().min(0).max(600),
  daily_dsa_practice_minutes: z.coerce.number().int().min(0).max(600),
  daily_meditation_morning_minutes: z.coerce.number().int().min(0).max(180),
  daily_meditation_night_minutes: z.coerce.number().int().min(0).max(180),
  daily_exercise_minutes: z.coerce.number().int().min(0).max(360),
  private_commitment_title: z.string().trim().min(1).max(80).default("Personal Commitment"),
  private_commitment_note: z.string().trim().max(400).optional().default(""),
  streak_rule_mode: z.enum(["completion_percent", "critical_tasks", "both"]).default("completion_percent"),
  streak_threshold_percent: z.coerce.number().int().min(1).max(100).default(80),
  streak_break_action: z.enum(["notify", "prompt_restart", "streak_only"]).default("notify"),
  selected_pillars: z.array(customPillarInputSchema).optional(),
  custom_journal_questions: z.array(journalQuestionSchema).max(15).optional(),
  in_app_enabled: z.boolean().default(true),
  wake_reminder: z.boolean().default(true),
  learning_reminder: z.boolean().default(true),
  dsa_reminder: z.boolean().default(true),
  meal_reminders: z.boolean().default(true),
  exercise_reminder: z.boolean().default(true),
  meditation_reminder: z.boolean().default(true),
  sleep_reminder: z.boolean().default(true),
});

export const taskSchema = z.object({
  id: z.string().uuid().optional(),
  category_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, "Task title is required").max(120),
  description: z.string().trim().max(500).optional().default(""),
  start_time: z.string().regex(timeRegex, "Invalid start time").nullable().optional(),
  end_time: z.string().regex(timeRegex, "Invalid end time").nullable().optional(),
  target_duration_minutes: z.coerce.number().int().min(0).max(720),
  recurrence_type: z.enum(["daily", "weekdays", "weekends", "weekly", "custom", "once"]),
  recurrence_days: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4, 5, 6]),
  once_date: z.string().regex(dateRegex).nullable().optional(),
  reminder_enabled: z.boolean().default(true),
  reminder_minutes_before: z.coerce.number().int().min(0).max(180).default(0),
  reminder_time: z.string().regex(timeRegex).nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  is_private: z.boolean().default(false),
  is_streak_critical: z.boolean().default(false),
  streak_critical_note: z.string().trim().max(240).optional().default(""),
  is_paused: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

export const occurrenceStatusSchema = z.object({
  occurrence_id: z.string().uuid(),
  status: z.enum(["upcoming", "in_progress", "completed", "missed", "skipped"]),
  actual_duration_minutes: z.coerce.number().int().min(0).max(1440).nullable().optional(),
  actual_time_value: z.string().regex(timeRegex).nullable().optional(),
  phone_free_maintained: z.boolean().nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  source: z.enum(["manual", "timer", "notification", "review", "system"]).default("manual"),
});

export const taskCategorySchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(1).max(16),
  name: z.string().trim().min(1).max(60),
  group_type: z.enum(["discipline", "learning", "fitness", "meditation", "personal", "custom"]),
  description: z.string().trim().max(300).optional().default(""),
  daily_target_minutes: z.coerce.number().int().min(0).max(720).default(0),
  is_private: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

export const learningLogSchema = z.object({
  id: z.string().uuid().optional(),
  log_date: z.string().regex(dateRegex),
  track_code: z.string().trim().min(1).max(16),
  topic: z.string().trim().min(1, "Topic is required").max(160),
  subtopic: z.string().trim().max(160).optional().default(""),
  concepts_studied: z.string().trim().max(1000).optional().default(""),
  difficulty: z.enum(["beginner", "easy", "medium", "hard", "advanced"]).nullable().optional(),
  resources: z.array(z.string().trim().max(400)).default([]),
  duration_minutes: z.coerce.number().int().min(1, "Duration must be at least 1 minute").max(1440),
  session_slot: z.enum(["morning", "afternoon", "evening", "night", "general"]).nullable().optional(),
  notes: z.string().trim().max(2000).optional().default(""),
  task_id: z.string().uuid().nullable().optional(),
});

export const dsaProblemSchema = z.object({
  id: z.string().uuid().optional(),
  solved_date: z.string().regex(dateRegex),
  problem_name: z.string().trim().min(1, "Problem name is required").max(160),
  platform: z.string().trim().min(1).max(60),
  topic: z.string().trim().min(1).max(80),
  difficulty: z.enum(["easy", "medium", "hard"]),
  status: z.enum(["attempted", "solved", "revisit"]),
  problem_url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .refine((v) => !v || v.startsWith("http://") || v.startsWith("https://"), {
      message: "URL must start with http:// or https://",
    }),
  time_spent_minutes: z.coerce.number().int().min(0).max(720).default(0),
  notes: z.string().trim().max(1500).optional().default(""),
});

export const journalSchema = z.object({
  entry_date: z.string().regex(dateRegex),
  achieved: z.string().trim().max(2000).default(""),
  failed_to_complete: z.string().trim().max(2000).default(""),
  learned: z.string().trim().max(2000).default(""),
  distracted_by: z.string().trim().max(2000).default(""),
  improve_tomorrow: z.string().trim().max(2000).default(""),
  mood_rating: z.coerce.number().int().min(1).max(5).nullable().optional(),
  energy_rating: z.coerce.number().int().min(1).max(5).nullable().optional(),
  extra_notes: z.string().trim().max(2000).optional().default(""),
  custom_answers: z.record(z.string(), z.string().max(2000)).optional().default({}),
});

export const financeTransactionSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["expense", "income"]),
  amount: z.coerce.number().positive("Amount must be greater than 0").max(99999999),
  title: z.string().trim().min(1, "Title is required").max(120),
  category_id: z.string().uuid().nullable().optional(),
  account_id: z.string().uuid().nullable().optional(),
  payment_method: z.enum(["upi", "cash", "card", "bank", "other"]).default("upi"),
  transaction_date: z.string().regex(dateRegex),
  tags: z.array(z.string().trim().max(30)).default([]),
  note: z.string().trim().max(500).optional().default(""),
});

export const financeCategorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Category name is required").max(60),
  type: z.enum(["expense", "income"]),
  icon: z.string().trim().max(40).default("wallet"),
  monthly_limit: z.coerce.number().min(0).max(99999999).default(0),
  is_active: z.boolean().default(true),
});

export const financeAccountSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Account name is required").max(60),
  account_type: z.enum(["cash", "upi", "bank", "card", "wallet", "savings"]),
  opening_balance: z.coerce.number().min(-99999999).max(99999999).default(0),
  is_default: z.boolean().default(false),
});

export const financeBudgetSchema = z.object({
  month_key: z.string().regex(monthRegex, "Invalid month"),
  category_id: z.string().uuid().nullable().optional(),
  budget_amount: z.coerce.number().min(0).max(99999999),
  alert_threshold_percent: z.coerce.number().int().min(10).max(100).default(80),
});

export const financeRecurringSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["expense", "income"]),
  title: z.string().trim().min(1, "Title is required").max(120),
  amount: z.coerce.number().positive("Amount must be greater than 0").max(99999999),
  category_id: z.string().uuid().nullable().optional(),
  account_id: z.string().uuid().nullable().optional(),
  payment_method: z.enum(["upi", "cash", "card", "bank", "other"]).default("upi"),
  frequency: z.enum(["weekly", "monthly", "yearly"]).default("monthly"),
  day_of_month: z.coerce.number().int().min(1).max(31).default(1),
  next_due_date: z.string().regex(dateRegex),
  auto_remind: z.boolean().default(true),
  is_active: z.boolean().default(true),
  note: z.string().trim().max(500).optional().default(""),
});

export const profileSettingsSchema = z.object({
  full_name: z.string().trim().min(2).max(80),
  timezone: z.string().min(2).max(64),
  currency: z.string().min(3).max(3),
  wake_time: z.string().regex(timeRegex),
  phone_free_until: z.string().regex(timeRegex),
  sleep_time: z.string().regex(timeRegex),
  pre_sleep_phone_cutoff: z.string().regex(timeRegex),
  breakfast_time: z.string().regex(timeRegex),
  lunch_time: z.string().regex(timeRegex),
  dinner_time: z.string().regex(timeRegex),
  min_meal_gap_minutes: z.coerce.number().int().min(60).max(720),
  daily_fullstack_minutes: z.coerce.number().int().min(0).max(600),
  daily_tech_minutes: z.coerce.number().int().min(0).max(600),
  daily_dsa_concept_minutes: z.coerce.number().int().min(0).max(600),
  daily_dsa_practice_minutes: z.coerce.number().int().min(0).max(600),
  daily_meditation_morning_minutes: z.coerce.number().int().min(0).max(180),
  daily_meditation_night_minutes: z.coerce.number().int().min(0).max(180),
  daily_exercise_minutes: z.coerce.number().int().min(0).max(360),
  default_monthly_budget: z.coerce.number().min(0).max(10000000),
  private_commitment_title: z.string().trim().min(1).max(80),
  private_commitment_note: z.string().trim().max(400).optional().default(""),
});

export const notificationPrefsSchema = z.object({
  browser_enabled: z.boolean(),
  push_enabled: z.boolean(),
  in_app_enabled: z.boolean(),
  sound_enabled: z.boolean(),
  wake_reminder: z.boolean(),
  learning_reminder: z.boolean(),
  dsa_reminder: z.boolean(),
  meal_reminders: z.boolean(),
  exercise_reminder: z.boolean(),
  meditation_reminder: z.boolean(),
  sleep_reminder: z.boolean(),
  journal_reminder: z.boolean(),
  journal_reminder_time: z.string().regex(timeRegex),
  finance_budget_alerts: z.boolean(),
  quiet_hours_start: z.string().regex(timeRegex).nullable().optional(),
  quiet_hours_end: z.string().regex(timeRegex).nullable().optional(),
  default_snooze_minutes: z.coerce.number().int().refine((v) => [5, 10, 15, 30].includes(v)),
});

export const challengeSettingsSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).optional().default(""),
  start_date: z.string().regex(dateRegex),
  duration_days: z.coerce.number().int().min(7).max(365),
});
