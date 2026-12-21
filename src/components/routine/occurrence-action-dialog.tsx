"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { updateOccurrenceStatusAction } from "@/actions/tasks";
import type { TaskOccurrence, TaskStatus } from "@/types/database";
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

const STATUS_OPTIONS: Array<{ value: TaskStatus; label: string }> = [
  { value: "upcoming", label: "Upcoming" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "missed", label: "Missed" },
  { value: "skipped", label: "Skipped" },
];

function OccurrenceActionForm({
  occurrence,
  onClose,
  onOptimisticUpdate,
  onUpdated,
}: {
  occurrence: TaskOccurrence;
  onClose: () => void;
  onOptimisticUpdate?: (occId: string, patch: Partial<TaskOccurrence>) => void;
  onUpdated?: () => void;
}) {
  const [status, setStatus] = useState<TaskStatus>(
    occurrence.status === "upcoming" ? "completed" : occurrence.status
  );
  const [actualDuration, setActualDuration] = useState<string>(
    occurrence.actual_duration_minutes !== null && occurrence.actual_duration_minutes !== undefined
      ? String(occurrence.actual_duration_minutes)
      : occurrence.target_duration_minutes > 0
        ? String(occurrence.target_duration_minutes)
        : ""
  );
  const [actualTime, setActualTime] = useState<string>(
    occurrence.actual_time_value?.slice(0, 5) ?? ""
  );
  const [phoneFree, setPhoneFree] = useState(occurrence.phone_free_maintained ?? true);
  const [notes, setNotes] = useState(occurrence.notes ?? "");
  const [saving, setSaving] = useState(false);

  const showActualTime = Boolean(occurrence.metadata?.track_actual_time);
  const showPhoneFree = Boolean(occurrence.metadata?.track_phone_free);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const patch: Partial<TaskOccurrence> = {
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
      actual_duration_minutes: actualDuration ? Number(actualDuration) : null,
      actual_time_value: actualTime || null,
      phone_free_maintained: showPhoneFree ? phoneFree : null,
      notes: notes.trim() || null,
    };

    // Instant UI reflection + close dialog immediately (no spinner wait!)
    onOptimisticUpdate?.(occurrence.id, patch);
    onClose();
    setSaving(true);
    try {
      const res = await updateOccurrenceStatusAction({
        occurrence_id: occurrence.id,
        status,
        actual_duration_minutes: patch.actual_duration_minutes ?? null,
        actual_time_value: patch.actual_time_value ?? null,
        phone_free_maintained: patch.phone_free_maintained ?? null,
        notes: patch.notes ?? null,
        source: "manual",
      });
      if (!res.ok) {
        onOptimisticUpdate?.(occurrence.id, {
          status: occurrence.status,
          completed_at: occurrence.completed_at,
          actual_duration_minutes: occurrence.actual_duration_minutes,
          actual_time_value: occurrence.actual_time_value,
          phone_free_maintained: occurrence.phone_free_maintained,
          notes: occurrence.notes,
        });
        toast.error(res.error);
        return;
      }
      toast.success(`Saved "${occurrence.title_snapshot}" (${status.replace("_", " ")}).`);
      onUpdated?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Status</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatus(opt.value)}
              className={`rounded-xl border px-2 py-2 text-xs font-medium transition-colors cursor-pointer ${
                status === opt.value
                  ? "border-[#4F9D69] bg-[#EAF5EC] text-[#347A4D] font-semibold"
                  : "border-[#E5EBE5] bg-white text-[#586458] hover:bg-[#F7FAF7]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="actual_dur">Actual duration (min)</Label>
          <Input
            id="actual_dur"
            type="number"
            min={0}
            max={1440}
            placeholder="e.g. 45"
            value={actualDuration}
            onChange={(e) => setActualDuration(e.target.value)}
          />
        </div>
        {showActualTime && (
          <div className="space-y-1.5">
            <Label htmlFor="actual_time">Actual time</Label>
            <Input
              id="actual_time"
              type="time"
              value={actualTime}
              onChange={(e) => setActualTime(e.target.value)}
            />
          </div>
        )}
      </div>

      {showPhoneFree && (
        <div className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5">
          <div>
            <p className="text-xs font-medium text-[#202820]">Phone-free rule maintained?</p>
            <p className="text-[11px] text-[#788378]">Confirm whether you avoided the phone as planned.</p>
          </div>
          <Switch checked={phoneFree} onCheckedChange={setPhoneFree} />
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="occ_notes">Notes</Label>
        <Textarea
          id="occ_notes"
          placeholder="Optional reflection, reason if missed, or summary..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="min-h-[72px]"
        />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Save update
        </Button>
      </DialogFooter>
    </form>
  );
}

export function OccurrenceActionDialog({
  occurrence,
  onOpenChange,
  onOptimisticUpdate,
  onUpdated,
}: {
  occurrence: TaskOccurrence | null;
  onOpenChange: (open: boolean) => void;
  onOptimisticUpdate?: (occId: string, patch: Partial<TaskOccurrence>) => void;
  onUpdated?: () => void;
}) {
  return (
    <Dialog open={Boolean(occurrence)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{occurrence?.title_snapshot}</DialogTitle>
          <DialogDescription>
            Record completion status, actual timing, and notes. Every change is saved to history.
          </DialogDescription>
        </DialogHeader>
        {occurrence && (
          <OccurrenceActionForm
            key={`${occurrence.id}-${occurrence.updated_at}`}
            occurrence={occurrence}
            onClose={() => onOpenChange(false)}
            onOptimisticUpdate={onOptimisticUpdate}
            onUpdated={onUpdated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
