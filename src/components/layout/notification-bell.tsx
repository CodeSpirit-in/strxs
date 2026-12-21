"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, Clock, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  dismissNotificationAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  snoozeNotificationAction,
} from "@/actions/settings";
import { updateOccurrenceStatusAction } from "@/actions/tasks";
import type { AppNotification } from "@/types/database";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";

export function NotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .neq("status", "dismissed")
      .order("scheduled_for", { ascending: false })
      .limit(20);
    return (data ?? []) as AppNotification[];
  }, [userId]);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchNotifications();
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [fetchNotifications]);

  useEffect(() => {
    let active = true;
    fetchNotifications().then((data) => {
      if (active) setItems(data);
    });
    return () => {
      active = false;
    };
  }, [fetchNotifications]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      void loadNotifications();
    }
  }

  const unreadCount = items.filter(
    (n) => !n.read_at && n.status !== "completed" && n.status !== "dismissed"
  ).length;

  async function handleRead(id: string) {
    await markNotificationReadAction(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString(), status: "read" } : n)));
  }

  async function handleReadAll() {
    await markAllNotificationsReadAction();
    setItems((prev) => prev.map((n) => ({ ...n, read_at: new Date().toISOString(), status: "read" })));
  }

  async function handleSnooze(id: string, mins: number) {
    const res = await snoozeNotificationAction(id, mins);
    if (res.ok) {
      toast.success(res.message);
      loadNotifications();
    } else {
      toast.error(res.error);
    }
  }

  async function handleComplete(n: AppNotification) {
    if (!n.occurrence_id) return;
    const res = await updateOccurrenceStatusAction({
      occurrence_id: n.occurrence_id,
      status: "completed",
      source: "notification",
    });
    if (res.ok) {
      await markNotificationReadAction(n.id);
      toast.success("Task marked complete.");
      loadNotifications();
    } else {
      toast.error(res.error);
    }
  }

  async function handleDismiss(id: string) {
    await dismissNotificationAction(id);
    setItems((prev) => prev.filter((n) => n.id !== id));
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5EBE5] bg-white text-[#4f5b4f] transition-colors hover:bg-[#EAF5EC] hover:text-[#347A4D] cursor-pointer"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#4F9D69] px-1 text-[10px] font-semibold text-white tabular-nums">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[340px] p-0 overflow-hidden" align="end">
        <div className="flex items-center justify-between border-b border-[#E5EBE5] px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-[#202820]">Notifications</p>
            <p className="text-[11px] text-[#788378]">{unreadCount} unread</p>
          </div>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" onClick={handleReadAll} className="h-7 px-2 text-[11px]">
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-[#EEF2EE]">
          {loading && items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#788378]">Loading reminders...</div>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs font-medium text-[#202820]">All caught up</p>
              <p className="mt-1 text-[11px] text-[#788378]">
                Manage reminder times and push alerts in Settings.
              </p>
            </div>
          ) : (
            items.map((n) => {
              const unread = !n.read_at && n.status !== "completed";
              return (
                <div
                  key={n.id}
                  className={`px-4 py-3 transition-colors ${unread ? "bg-[#F4FAF5]" : "bg-white"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={n.action_url || "/routine"}
                      onClick={() => {
                        if (unread) handleRead(n.id);
                        setOpen(false);
                      }}
                      className="min-w-0 flex-1"
                    >
                      <p className="text-xs font-semibold text-[#202820] leading-snug">{n.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#667266] leading-relaxed">{n.body}</p>
                      <p className="mt-1 text-[10px] text-[#8d988d]">
                        {formatDistanceToNow(new Date(n.scheduled_for), { addSuffix: true })}
                        {n.status === "snoozed" ? " · Snoozed" : ""}
                      </p>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDismiss(n.id)}
                      className="rounded-md p-1 text-[#8d988d] hover:bg-[#EAF5EC] hover:text-[#202820] cursor-pointer"
                      aria-label="Dismiss"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {n.occurrence_id && n.status !== "completed" && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="h-6 px-2 text-[10px]"
                        onClick={() => handleComplete(n)}
                      >
                        <Check className="h-3 w-3" />
                        Done
                      </Button>
                    )}
                    {[5, 10, 15].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => handleSnooze(n.id, mins)}
                        className="inline-flex h-6 items-center gap-1 rounded-md border border-[#E5EBE5] bg-white px-2 text-[10px] font-medium text-[#586458] hover:bg-[#EAF5EC] hover:text-[#347A4D] cursor-pointer"
                      >
                        <Clock className="h-2.5 w-2.5" />
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
        <div className="border-t border-[#E5EBE5] bg-[#FAFCFA] px-4 py-2 text-center">
          <Link
            href="/settings?tab=notifications"
            onClick={() => setOpen(false)}
            className="text-xs font-medium text-[#347A4D] hover:underline"
          >
            Notification Preferences
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
