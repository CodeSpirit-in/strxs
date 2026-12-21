"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveTaskAction } from "@/actions/tasks";
import type { RecurrenceType, Task, TaskCategory, TaskPriority } from "@/types/database";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

const DAYS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

function TaskFormBody({
  categories,
  task,
  defaultDate,
  onClose,
  onSaved,
}: {
  categories: TaskCategory[];
  task?: Task | null;
  defaultDate: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [categoryId, setCategoryId] = useState<string>(
    task?.category_id ?? categories[0]?.id ?? ""
  );
  const [startTime, setStartTime] = useState(task ? (task.start_time?.slice(0, 5) ?? "") : "09:00");
  const [endTime, setEndTime] = useState(task ? (task.end_time?.slice(0, 5) ?? "") : "09:30");
  const [duration, setDuration] = useState(task?.target_duration_minutes ?? 30);
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>(
    task?.recurrence_type ?? "daily"
  );
  const [recurrenceDays, setRecurrenceDays] = useState<number[]>(
    task?.recurrence_days ?? [0, 1, 2, 3, 4, 5, 6]
  );
  const [onceDate, setOnceDate] = useState(task?.once_date ?? defaultDate);
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "medium");
  const [reminderEnabled, setReminderEnabled] = useState(task?.reminder_enabled ?? true);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(
    task?.reminder_minutes_before ?? 0
  );
  const [isPrivate, setIsPrivate] = useState(task?.is_private ?? false);
  const [isStreakCritical, setIsStreakCritical] = useState(task?.is_streak_critical ?? false);

  function toggleDay(dayVal: number) {
    setRecurrenceDays((prev) =>
      prev.includes(dayVal) ? prev.filter((d) => d !== dayVal) : [...prev, dayVal].sort()
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a task title.");
      return;
    }
    setSaving(true);
    try {
      const res = await saveTaskAction({
        id: task?.id,
        category_id: categoryId || null,
        title: title.trim(),
        description: description.trim(),
        start_time: startTime || null,
        end_time: endTime || null,
        target_duration_minutes: duration,
        recurrence_type: recurrenceType,
        recurrence_days: recurrenceDays.length > 0 ? recurrenceDays : [0, 1, 2, 3, 4, 5, 6],
        once_date: recurrenceType === "once" ? onceDate : null,
        reminder_enabled: reminderEnabled,
        reminder_minutes_before: reminderMinutesBefore,
        reminder_time: startTime || null,
        priority,
        is_private: isPrivate,
        is_streak_critical: isStreakCritical,
        is_paused: task?.is_paused ?? false,
        is_active: true,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      onClose();
      onSaved?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="task_title">Title</Label>
        <Input
          id="task_title"
          placeholder="e.g., Morning walk, Read 20 pages..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="task_category">Category</Label>
          <select
            id="task_category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm text-[#202820] focus:border-[#4F9D69] focus:outline-none"
          >
            <option value="">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} – {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task_priority">Priority</Label>
          <select
            id="task_priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm text-[#202820] focus:border-[#4F9D69] focus:outline-none"
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="task_desc">Description / Notes</Label>
        <Textarea
          id="task_desc"
          placeholder="Optional instructions or completion criteria..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="min-h-[68px]"
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="task_start">Start time</Label>
          <Input
            id="task_start"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task_end">End time</Label>
          <Input
            id="task_end"
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task_dur">Target (min)</Label>
          <Input
            id="task_dur"
            type="number"
            min={0}
            max={720}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="task_recurrence">Recurrence</Label>
          <select
            id="task_recurrence"
            value={recurrenceType}
            onChange={(e) => setRecurrenceType(e.target.value as RecurrenceType)}
            className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm text-[#202820] focus:border-[#4F9D69] focus:outline-none"
          >
            <option value="daily">Every day</option>
            <option value="weekdays">Weekdays (Mon–Fri)</option>
            <option value="weekends">Weekends (Sat–Sun)</option>
            <option value="weekly">Weekly (custom days)</option>
            <option value="custom">Custom days</option>
            <option value="once">One-time task</option>
          </select>
        </div>
        {recurrenceType === "once" ? (
          <div className="space-y-1.5">
            <Label htmlFor="task_once_date">Date</Label>
            <Input
              id="task_once_date"
              type="date"
              value={onceDate}
              onChange={(e) => setOnceDate(e.target.value)}
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="task_lead">Remind before (min)</Label>
            <Input
              id="task_lead"
              type="number"
              min={0}
              max={180}
              value={reminderMinutesBefore}
              onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
            />
          </div>
        )}
      </div>

      {(recurrenceType === "weekly" || recurrenceType === "custom") && (
        <div className="space-y-1.5">
          <Label>Active days</Label>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((d) => {
              const selected = recurrenceDays.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDay(d.value)}
                  className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#4F9D69] text-white"
                      : "border border-[#E5EBE5] bg-white text-[#586458] hover:bg-[#EAF5EC]"
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5">
        <div>
          <p className="text-xs font-medium text-[#202820]">Enable reminder alert</p>
          <p className="text-[11px] text-[#788378]">Sends in-app &amp; push reminder at scheduled time.</p>
        </div>
        <Switch checked={reminderEnabled} onCheckedChange={setReminderEnabled} />
      </div>

      <div className="flex items-center justify-between rounded-xl border border-[#f2e2bf] bg-[#FDFBF5] px-3.5 py-2.5">
        <div>
          <p className="text-xs font-medium text-[#7d5111]">Streak-critical (non-negotiable)</p>
          <p className="text-[11px] text-[#9A6416]">Missing this task breaks or triggers your streak restart rule.</p>
        </div>
        <Switch checked={isStreakCritical} onCheckedChange={setIsStreakCritical} />
      </div>

      <div className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5">
        <div>
          <p className="text-xs font-medium text-[#202820]">Private task</p>
          <p className="text-[11px] text-[#788378]">Hides title inside push notification previews.</p>
        </div>
        <Switch checked={isPrivate} onCheckedChange={setIsPrivate} />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {task ? "Save changes" : "Create task"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TaskFormDialog({
  open,
  onOpenChange,
  categories,
  task,
  defaultDate,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: TaskCategory[];
  task?: Task | null;
  defaultDate: string;
  onSaved?: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{task ? "Edit Task" : "Create New Task"}</DialogTitle>
          <DialogDescription>
            {task
              ? "Changes apply to upcoming schedule without overwriting past history."
              : "Add a custom habit or one-time task to your personal routine."}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <TaskFormBody
            key={task ? `${task.id}-${task.updated_at}` : `new-${defaultDate}`}
            categories={categories}
            task={task}
            defaultDate={defaultDate}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
