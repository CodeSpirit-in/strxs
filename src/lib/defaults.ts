import { addMinutesToTime } from "@/lib/date";
import type { CategoryGroupType, FinanceType, JournalQuestion, TaskPriority } from "@/types/database";

export const DEFAULT_JOURNAL_QUESTIONS: JournalQuestion[] = [
  {
    id: "achieved",
    label: "What did I achieve today?",
    placeholder: "Wins, completed habits, goals hit...",
    required: false,
  },
  {
    id: "failed",
    label: "What did I fail to complete?",
    placeholder: "Tasks missed and honest reasons...",
    required: false,
  },
  {
    id: "learned",
    label: "What did I learn?",
    placeholder: "Insights or personal lessons...",
    required: false,
  },
  {
    id: "distracted",
    label: "What distracted me?",
    placeholder: "Phone, low energy, environment...",
    required: false,
  },
  {
    id: "improve",
    label: "What should I improve tomorrow?",
    placeholder: "One clear adjustment for tomorrow...",
    required: false,
  },
];

export const DEFAULT_DISCIPLINE_PRESET_META = {
  id: "discipline-90-dev",
  name: "90-Day Discipline & Dev Blueprint",
  description:
    "Includes optional P1–P5 personal discipline habits (Morning, Sleep, Private Commitment, Fitness & Food, Daily Review) and S1–S5 developer/learning tracks (Full Stack, Tech Knowledge, DSA Concepts, DSA Practice, Meditation). Fully editable before saving.",
};

export const TIMEZONE_OPTIONS = [
  { value: "Asia/Kolkata", label: "India Standard Time (Asia/Kolkata)" },
  { value: "Asia/Dubai", label: "Gulf Standard Time (Asia/Dubai)" },
  { value: "Asia/Singapore", label: "Singapore Time (Asia/Singapore)" },
  { value: "Europe/London", label: "London (Europe/London)" },
  { value: "Europe/Berlin", label: "Central Europe (Europe/Berlin)" },
  { value: "America/New_York", label: "US Eastern (America/New_York)" },
  { value: "America/Chicago", label: "US Central (America/Chicago)" },
  { value: "America/Los_Angeles", label: "US Pacific (America/Los_Angeles)" },
  { value: "Australia/Sydney", label: "Sydney (Australia/Sydney)" },
  { value: "UTC", label: "UTC" },
];

export const CURRENCY_OPTIONS = [
  { code: "INR", symbol: "₹", label: "Indian Rupee (₹ INR)" },
  { code: "USD", symbol: "$", label: "US Dollar ($ USD)" },
  { code: "EUR", symbol: "€", label: "Euro (€ EUR)" },
  { code: "GBP", symbol: "£", label: "British Pound (£ GBP)" },
  { code: "AED", symbol: "د.إ", label: "UAE Dirham (AED)" },
  { code: "CAD", symbol: "CA$", label: "Canadian Dollar (CAD)" },
  { code: "AUD", symbol: "A$", label: "Australian Dollar (AUD)" },
];

export const DSA_PLATFORMS = ["LeetCode", "Codeforces", "GeeksforGeeks", "CodeChef", "HackerRank", "AtCoder", "Other"];

export const DSA_TOPICS = [
  "Arrays",
  "Strings",
  "Hash Map",
  "Two Pointers",
  "Sliding Window",
  "Binary Search",
  "Linked List",
  "Stack & Queue",
  "Recursion & Backtracking",
  "Trees & BST",
  "Heaps",
  "Graphs",
  "Dynamic Programming",
  "Greedy",
  "Bit Manipulation",
  "Math & Number Theory",
];

export const FULLSTACK_TOPICS = [
  "React",
  "Next.js",
  "TypeScript",
  "Backend Development",
  "REST / GraphQL APIs",
  "PostgreSQL & Database",
  "Auth & Security",
  "System Design",
];

export interface DefaultTaskCategory {
  code: string;
  name: string;
  group_type: CategoryGroupType;
  description: string;
  icon: string;
  daily_target_minutes: number;
  sort_order: number;
  is_private: boolean;
  enabled?: boolean;
}

export function buildDefaultTaskCategories(opts: {
  privateCommitmentTitle: string;
  privateCommitmentNote?: string;
  dailyFullstackMinutes: number;
  dailyTechMinutes: number;
  dailyDsaConceptMinutes: number;
  dailyDsaPracticeMinutes: number;
  dailyMeditationMorningMinutes: number;
  dailyMeditationNightMinutes: number;
  dailyExerciseMinutes: number;
}): DefaultTaskCategory[] {
  return [
    {
      code: "P1",
      name: "Morning Routine",
      group_type: "discipline",
      description: "Wake-up time discipline and phone-free morning window.",
      icon: "sunrise",
      daily_target_minutes: 60,
      sort_order: 1,
      is_private: false,
    },
    {
      code: "P2",
      name: "Sleep Discipline",
      group_type: "discipline",
      description: "Bedtime consistency and pre-sleep phone cutoff.",
      icon: "moon",
      daily_target_minutes: 0,
      sort_order: 2,
      is_private: false,
    },
    {
      code: "P3",
      name: opts.privateCommitmentTitle || "Personal Commitment",
      group_type: "personal",
      description: opts.privateCommitmentNote || "Private personal discipline rule. Editable anytime.",
      icon: "lock",
      daily_target_minutes: 0,
      sort_order: 3,
      is_private: true,
    },
    {
      code: "P4",
      name: "Fitness & Food",
      group_type: "fitness",
      description: "Exercise duration, breakfast, lunch, and dinner timing consistency.",
      icon: "dumbbell",
      daily_target_minutes: opts.dailyExerciseMinutes,
      sort_order: 4,
      is_private: false,
    },
    {
      code: "P5",
      name: "Daily Discipline",
      group_type: "discipline",
      description: "Daily review, missed-task reflection, and 90-day commitment tracking.",
      icon: "shield-check",
      daily_target_minutes: 10,
      sort_order: 5,
      is_private: false,
    },
    {
      code: "S1",
      name: "Full Stack Development",
      group_type: "learning",
      description: "React, Next.js, TypeScript, backend APIs, and database mastery.",
      icon: "code",
      daily_target_minutes: opts.dailyFullstackMinutes,
      sort_order: 6,
      is_private: false,
    },
    {
      code: "S2",
      name: "Technical Knowledge",
      group_type: "learning",
      description: "Core CS concepts, system architecture, docs, and reading notes.",
      icon: "book-open",
      daily_target_minutes: opts.dailyTechMinutes,
      sort_order: 7,
      is_private: false,
    },
    {
      code: "S3",
      name: "DSA Concepts",
      group_type: "learning",
      description: "Data structures, algorithms theory, patterns, and complexity notes.",
      icon: "brain",
      daily_target_minutes: opts.dailyDsaConceptMinutes,
      sort_order: 8,
      is_private: false,
    },
    {
      code: "S4",
      name: "DSA Practice",
      group_type: "learning",
      description: "Hands-on problem solving across LeetCode, GFG, Codeforces, etc.",
      icon: "terminal",
      daily_target_minutes: opts.dailyDsaPracticeMinutes,
      sort_order: 9,
      is_private: false,
    },
    {
      code: "S5",
      name: "Meditation",
      group_type: "meditation",
      description: "Morning and night mindfulness sessions tracked separately.",
      icon: "wind",
      daily_target_minutes: opts.dailyMeditationMorningMinutes + opts.dailyMeditationNightMinutes,
      sort_order: 10,
      is_private: false,
    },
  ];
}

export interface DefaultTaskTemplate {
  category_code: string;
  task_code: string;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  target_duration_minutes: number;
  priority: TaskPriority;
  is_private?: boolean;
  sort_order: number;
  metadata?: Record<string, unknown>;
}

export function buildDefaultRoutineTasks(opts: {
  wake_time: string;
  phone_free_until: string;
  sleep_time: string;
  pre_sleep_phone_cutoff: string;
  breakfast_time: string;
  lunch_time: string;
  dinner_time: string;
  daily_fullstack_minutes: number;
  daily_tech_minutes: number;
  daily_dsa_concept_minutes: number;
  daily_dsa_practice_minutes: number;
  daily_meditation_morning_minutes: number;
  daily_meditation_night_minutes: number;
  daily_exercise_minutes: number;
  private_commitment_title: string;
  private_commitment_note?: string;
}): DefaultTaskTemplate[] {
  const s1Start = addMinutesToTime(opts.breakfast_time, 30);
  const s2Start = addMinutesToTime(s1Start, Math.max(30, opts.daily_fullstack_minutes));
  const s3Start = addMinutesToTime(s2Start, Math.max(30, opts.daily_tech_minutes));
  const s4Start = addMinutesToTime(s3Start, Math.max(30, opts.daily_dsa_concept_minutes));
  const exerciseStart = addMinutesToTime(opts.wake_time, 60);

  return [
    {
      category_code: "P1",
      task_code: "P1-WAKE",
      title: "Wake up on target",
      description: "Wake up at your configured morning time and record your actual wake-up time.",
      start_time: opts.wake_time,
      end_time: addMinutesToTime(opts.wake_time, 15),
      target_duration_minutes: 15,
      priority: "high",
      sort_order: 1,
      metadata: { track_actual_time: true, discipline_type: "wake_up" },
    },
    {
      category_code: "P1",
      task_code: "P1-PHONE",
      title: "Phone-free morning discipline",
      description: "Avoid using your phone until your configured phone-free cutoff time.",
      start_time: opts.wake_time,
      end_time: opts.phone_free_until,
      target_duration_minutes: 60,
      priority: "high",
      sort_order: 2,
      metadata: { track_phone_free: true, phone_free_until: opts.phone_free_until },
    },
    {
      category_code: "S5",
      task_code: "S5-AM",
      title: "Morning Meditation",
      description: "Calm breathing and focus session to begin the day with clarity.",
      start_time: addMinutesToTime(opts.wake_time, 20),
      end_time: addMinutesToTime(opts.wake_time, 20 + Math.max(5, opts.daily_meditation_morning_minutes)),
      target_duration_minutes: opts.daily_meditation_morning_minutes,
      priority: "medium",
      sort_order: 3,
      metadata: { session_slot: "morning" },
    },
    {
      category_code: "P4",
      task_code: "P4-GYM",
      title: "Gym / Exercise",
      description: "Complete your daily workout and record actual exercise duration.",
      start_time: exerciseStart,
      end_time: addMinutesToTime(exerciseStart, Math.max(15, opts.daily_exercise_minutes)),
      target_duration_minutes: opts.daily_exercise_minutes,
      priority: "high",
      sort_order: 4,
      metadata: { discipline_type: "exercise" },
    },
    {
      category_code: "P4",
      task_code: "P4-BREAKFAST",
      title: "Breakfast",
      description: "Eat breakfast on or before your target breakfast time.",
      start_time: opts.breakfast_time,
      end_time: addMinutesToTime(opts.breakfast_time, 30),
      target_duration_minutes: 30,
      priority: "medium",
      sort_order: 5,
      metadata: { meal_type: "breakfast", track_actual_time: true },
    },
    {
      category_code: "S1",
      task_code: "S1-DEV",
      title: "Full Stack Development",
      description: "Deep study or building with React, Next.js, TypeScript, APIs, or databases.",
      start_time: s1Start,
      end_time: addMinutesToTime(s1Start, Math.max(15, opts.daily_fullstack_minutes)),
      target_duration_minutes: opts.daily_fullstack_minutes,
      priority: "high",
      sort_order: 6,
      metadata: { track_code: "S1" },
    },
    {
      category_code: "S2",
      task_code: "S2-TECH",
      title: "Technical Knowledge",
      description: "Read documentation, articles, architecture concepts, and write notes.",
      start_time: s2Start,
      end_time: addMinutesToTime(s2Start, Math.max(15, opts.daily_tech_minutes)),
      target_duration_minutes: opts.daily_tech_minutes,
      priority: "medium",
      sort_order: 7,
      metadata: { track_code: "S2" },
    },
    {
      category_code: "S3",
      task_code: "S3-DSA-C",
      title: "DSA Concepts",
      description: "Study data structures, algorithms, intuition, and time/space complexity.",
      start_time: s3Start,
      end_time: addMinutesToTime(s3Start, Math.max(15, opts.daily_dsa_concept_minutes)),
      target_duration_minutes: opts.daily_dsa_concept_minutes,
      priority: "high",
      sort_order: 8,
      metadata: { track_code: "S3" },
    },
    {
      category_code: "S4",
      task_code: "S4-DSA-P",
      title: "DSA Practice",
      description: "Solve DSA problems and log difficulty, platform, and links.",
      start_time: s4Start,
      end_time: addMinutesToTime(s4Start, Math.max(15, opts.daily_dsa_practice_minutes)),
      target_duration_minutes: opts.daily_dsa_practice_minutes,
      priority: "high",
      sort_order: 9,
      metadata: { track_code: "S4" },
    },
    {
      category_code: "P4",
      task_code: "P4-LUNCH",
      title: "Lunch",
      description: "Eat lunch on schedule while respecting your meal gap preference.",
      start_time: opts.lunch_time,
      end_time: addMinutesToTime(opts.lunch_time, 30),
      target_duration_minutes: 30,
      priority: "medium",
      sort_order: 10,
      metadata: { meal_type: "lunch", track_actual_time: true },
    },
    {
      category_code: "P4",
      task_code: "P4-DINNER",
      title: "Dinner",
      description: "Complete dinner on time to support healthy digestion and sleep.",
      start_time: opts.dinner_time,
      end_time: addMinutesToTime(opts.dinner_time, 30),
      target_duration_minutes: 30,
      priority: "medium",
      sort_order: 11,
      metadata: { meal_type: "dinner", track_actual_time: true },
    },
    {
      category_code: "P3",
      task_code: "P3-PRIV",
      title: opts.private_commitment_title || "Personal Commitment",
      description: opts.private_commitment_note || "Private personal rule — visible only to you.",
      start_time: "21:30",
      end_time: "21:45",
      target_duration_minutes: 0,
      priority: "high",
      is_private: true,
      sort_order: 12,
      metadata: { private_rule: true },
    },
    {
      category_code: "P5",
      task_code: "P5-REVIEW",
      title: "Daily Discipline Review & Journal",
      description: "Review completed vs missed tasks and complete your daily journal reflection.",
      start_time: "22:00",
      end_time: "22:15",
      target_duration_minutes: 15,
      priority: "high",
      sort_order: 13,
      metadata: { discipline_type: "daily_review" },
    },
    {
      category_code: "S5",
      task_code: "S5-PM",
      title: "Night Meditation",
      description: "Wind down with quiet mindfulness before sleep.",
      start_time: addMinutesToTime(opts.sleep_time, -30),
      end_time: addMinutesToTime(opts.sleep_time, -30 + Math.max(5, opts.daily_meditation_night_minutes)),
      target_duration_minutes: opts.daily_meditation_night_minutes,
      priority: "medium",
      sort_order: 14,
      metadata: { session_slot: "night" },
    },
    {
      category_code: "P2",
      task_code: "P2-SLEEP",
      title: "Sleep Discipline",
      description: `Phone away after ${opts.pre_sleep_phone_cutoff} and sleep on time.`,
      start_time: opts.pre_sleep_phone_cutoff,
      end_time: opts.sleep_time,
      target_duration_minutes: 0,
      priority: "high",
      sort_order: 15,
      metadata: { discipline_type: "sleep", track_actual_time: true, track_phone_free: true },
    },
  ];
}

export const DEFAULT_FINANCE_CATEGORIES: Array<{
  name: string;
  type: FinanceType;
  icon: string;
  monthly_limit: number;
  sort_order: number;
}> = [
  { name: "Food & Groceries", type: "expense", icon: "utensils", monthly_limit: 4000, sort_order: 1 },
  { name: "Rent & Hostel", type: "expense", icon: "home", monthly_limit: 0, sort_order: 2 },
  { name: "Travel & Commute", type: "expense", icon: "bus", monthly_limit: 1500, sort_order: 3 },
  { name: "Bills & Recharge", type: "expense", icon: "smartphone", monthly_limit: 1000, sort_order: 4 },
  { name: "Fitness & Health", type: "expense", icon: "dumbbell", monthly_limit: 1500, sort_order: 5 },
  { name: "Education & Books", type: "expense", icon: "book-open", monthly_limit: 1000, sort_order: 6 },
  { name: "Shopping", type: "expense", icon: "shopping-bag", monthly_limit: 2000, sort_order: 7 },
  { name: "Subscriptions", type: "expense", icon: "repeat", monthly_limit: 500, sort_order: 8 },
  { name: "Entertainment", type: "expense", icon: "film", monthly_limit: 1000, sort_order: 9 },
  { name: "Other Expense", type: "expense", icon: "wallet", monthly_limit: 1000, sort_order: 10 },
  { name: "Salary", type: "income", icon: "briefcase", monthly_limit: 0, sort_order: 1 },
  { name: "Allowance / Family", type: "income", icon: "heart-handshake", monthly_limit: 0, sort_order: 2 },
  { name: "Freelance / Side Work", type: "income", icon: "laptop", monthly_limit: 0, sort_order: 3 },
  { name: "Other Income", type: "income", icon: "trending-up", monthly_limit: 0, sort_order: 4 },
];

export const DEFAULT_FINANCE_ACCOUNTS = [
  { name: "UPI / Bank", account_type: "upi" as const, is_default: true },
  { name: "Cash", account_type: "cash" as const, is_default: false },
  { name: "Savings Account", account_type: "savings" as const, is_default: false },
];
