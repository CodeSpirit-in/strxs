"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  forgotPasswordAction,
  logoutAction,
  resetPasswordAction,
  updateEmailAction,
} from "@/actions/auth";
import {
  restartChallengeAction,
  saveChallengeSettingsAction,
  sendTestNotificationAction,
  updateNotificationPreferencesAction,
  updateProfileSettingsAction,
} from "@/actions/settings";
import { deleteTaskCategoryAction, saveTaskCategoryAction } from "@/actions/tasks";
import { CURRENCY_OPTIONS, TIMEZONE_OPTIONS } from "@/lib/defaults";
import type {
  CategoryGroupType,
  Challenge,
  NotificationPreferences,
  Profile,
  PushSubscriptionRecord,
  Task,
  TaskCategory,
} from "@/types/database";
import { PlanRulesPanel } from "./plan-rules-panel";
import { AlarmSoundStudio } from "./alarm-sound-studio";
import { PageTabsBar } from "@/components/shared/page-tabs";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function SettingsWorkspace({
  initialTab,
  email,
  profile,
  activeChallenge,
  challengeHistory,
  categories,
  activeTasks,
  notificationPrefs,
  activePushSubs,
  webPushServerReady,
  vapidPublicKey,
}: {
  initialTab: string;
  email: string;
  profile: Profile;
  activeChallenge: Challenge | null;
  challengeHistory: Challenge[];
  categories: TaskCategory[];
  activeTasks: Task[];
  notificationPrefs: NotificationPreferences | null;
  activePushSubs: PushSubscriptionRecord[];
  webPushServerReady: boolean;
  vapidPublicKey: string;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);

  // Profile & Routine Defaults
  const [pForm, setPForm] = useState({
    full_name: profile.full_name,
    timezone: profile.timezone,
    currency: profile.currency,
    default_monthly_budget: Number(profile.default_monthly_budget ?? 0),
    wake_time: profile.wake_time.slice(0, 5),
    phone_free_until: profile.phone_free_until.slice(0, 5),
    sleep_time: profile.sleep_time.slice(0, 5),
    pre_sleep_phone_cutoff: profile.pre_sleep_phone_cutoff.slice(0, 5),
    breakfast_time: profile.breakfast_time.slice(0, 5),
    lunch_time: profile.lunch_time.slice(0, 5),
    dinner_time: profile.dinner_time.slice(0, 5),
    min_meal_gap_minutes: profile.min_meal_gap_minutes,
    daily_fullstack_minutes: profile.daily_fullstack_minutes,
    daily_tech_minutes: profile.daily_tech_minutes,
    daily_dsa_concept_minutes: profile.daily_dsa_concept_minutes,
    daily_dsa_practice_minutes: profile.daily_dsa_practice_minutes,
    daily_meditation_morning_minutes: profile.daily_meditation_morning_minutes,
    daily_meditation_night_minutes: profile.daily_meditation_night_minutes,
    daily_exercise_minutes: profile.daily_exercise_minutes,
    private_commitment_title: profile.private_commitment_title,
    private_commitment_note: profile.private_commitment_note ?? "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Challenge settings
  const [cName, setCName] = useState(activeChallenge?.name ?? "CHANGE MYSELF – 90 DAYS");
  const [cDesc, setCDesc] = useState(activeChallenge?.description ?? "");
  const [cStart, setCStart] = useState(activeChallenge?.start_date ?? new Date().toISOString().slice(0, 10));
  const [cDuration, setCDuration] = useState(activeChallenge?.duration_days ?? 90);
  const [savingChallenge, setSavingChallenge] = useState(false);
  const [restartReason, setRestartReason] = useState("");
  const [restartDialogOpen, setRestartDialogOpen] = useState(false);

  // Custom Category state
  const [catCode, setCatCode] = useState("");
  const [catName, setCatName] = useState("");
  const [catGroup, setCatGroup] = useState<CategoryGroupType>("custom");
  const [catTarget, setCatTarget] = useState(30);
  const [savingCat, setSavingCat] = useState(false);

  // Notifications state
  const [nForm, setNForm] = useState({
    browser_enabled: notificationPrefs?.browser_enabled ?? false,
    push_enabled: notificationPrefs?.push_enabled ?? false,
    in_app_enabled: notificationPrefs?.in_app_enabled ?? true,
    sound_enabled: notificationPrefs?.sound_enabled ?? true,
    wake_reminder: notificationPrefs?.wake_reminder ?? true,
    learning_reminder: notificationPrefs?.learning_reminder ?? true,
    dsa_reminder: notificationPrefs?.dsa_reminder ?? true,
    meal_reminders: notificationPrefs?.meal_reminders ?? true,
    exercise_reminder: notificationPrefs?.exercise_reminder ?? true,
    meditation_reminder: notificationPrefs?.meditation_reminder ?? true,
    sleep_reminder: notificationPrefs?.sleep_reminder ?? true,
    journal_reminder: notificationPrefs?.journal_reminder ?? true,
    journal_reminder_time: notificationPrefs?.journal_reminder_time?.slice(0, 5) ?? "22:00",
    finance_budget_alerts: notificationPrefs?.finance_budget_alerts ?? true,
    quiet_hours_start: notificationPrefs?.quiet_hours_start?.slice(0, 5) ?? "",
    quiet_hours_end: notificationPrefs?.quiet_hours_end?.slice(0, 5) ?? "",
    default_snooze_minutes: notificationPrefs?.default_snooze_minutes ?? 10,
  });
  const [savingNotif, setSavingNotif] = useState(false);
  const [subscribingPush, setSubscribingPush] = useState(false);

  // Account & Security state
  const [newEmail, setNewEmail] = useState(email);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateProfileSettingsAction(pForm);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveChallenge(e: React.FormEvent) {
    e.preventDefault();
    setSavingChallenge(true);
    try {
      const res = await saveChallengeSettingsAction({
        id: activeChallenge?.id,
        name: cName,
        description: cDesc,
        start_date: cStart,
        duration_days: cDuration,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    } finally {
      setSavingChallenge(false);
    }
  }

  async function handleRestartChallenge() {
    const res = await restartChallengeAction({
      reason: restartReason.trim() || "Fresh start requested",
      name: cName,
      duration_days: cDuration,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.message);
    setRestartReason("");
    router.refresh();
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catCode.trim() || !catName.trim()) return;
    setSavingCat(true);
    try {
      const res = await saveTaskCategoryAction({
        code: catCode.trim(),
        name: catName.trim(),
        group_type: catGroup,
        daily_target_minutes: catTarget,
        is_private: false,
        is_active: true,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setCatCode("");
      setCatName("");
      router.refresh();
    } finally {
      setSavingCat(false);
    }
  }

  async function handleSaveNotifications(e: React.FormEvent) {
    e.preventDefault();
    setSavingNotif(true);
    try {
      const res = await updateNotificationPreferencesAction({
        ...nForm,
        quiet_hours_start: nForm.quiet_hours_start || null,
        quiet_hours_end: nForm.quiet_hours_end || null,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    } finally {
      setSavingNotif(false);
    }
  }

  async function handleEnableWebPush() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.error("This browser does not support notifications.");
      return;
    }
    setSubscribingPush(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("Notification permission was denied. Enable it in browser settings.");
        return;
      }

      if (!webPushServerReady || !vapidPublicKey) {
        setNForm((prev) => ({ ...prev, browser_enabled: true }));
        toast.info("Browser permission granted. Add VAPID keys on the server to enable closed-app Web Push.");
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const subJson = subscription.toJSON();
      const resp = await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
          deviceLabel: navigator.userAgent.slice(0, 60),
        }),
      });

      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}));
        toast.error(body.error || "Could not save push subscription.");
        return;
      }

      setNForm((prev) => ({ ...prev, browser_enabled: true, push_enabled: true }));
      toast.success("Web Push enabled for this device!");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to subscribe to push alerts.");
    } finally {
      setSubscribingPush(false);
    }
  }

  async function handleDeleteAccount() {
    const resp = await fetch("/api/account/delete", { method: "DELETE" });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      toast.error(body.error || "Account deletion failed.");
      return;
    }
    toast.success("Your account has been permanently deleted.");
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#202820]">
          Settings &amp; Personalization
        </h1>
        <p className="text-xs sm:text-sm text-[#788378]">
          Customize every target, schedule default, category, finance currency, and notification
          rule for your own account.
        </p>
      </div>

      <PageTabsBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          { id: "profile", label: "Profile & Routine" },
          { id: "plan", label: "Plan, Rules & Questions" },
          { id: "challenge", label: "Challenge" },
          { id: "categories", label: "Task Categories" },
          { id: "notifications", label: "Notifications" },
          { id: "account", label: "Account & Data" },
        ]}
      />

      {activeTab === "plan" && (
        <PlanRulesPanel profile={profile} activeTasks={activeTasks} />
      )}

      {activeTab === "profile" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Personal Defaults &amp; Targets</CardTitle>
            <CardDescription>
              Every user manages their own timezone, schedule targets, private P3 title, and monthly budget.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="s_name">Full name</Label>
                  <Input
                    id="s_name"
                    value={pForm.full_name}
                    onChange={(e) => setPForm({ ...pForm, full_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_tz">Timezone</Label>
                  <select
                    id="s_tz"
                    value={pForm.timezone}
                    onChange={(e) => setPForm({ ...pForm, timezone: e.target.value })}
                    className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                  >
                    {TIMEZONE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_cur">Finance currency</Label>
                  <select
                    id="s_cur"
                    value={pForm.currency}
                    onChange={(e) => setPForm({ ...pForm, currency: e.target.value })}
                    className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_wake">Wake-up target (P1)</Label>
                  <Input id="s_wake" type="time" value={pForm.wake_time} onChange={(e) => setPForm({ ...pForm, wake_time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_pf">Phone-free until (P1)</Label>
                  <Input id="s_pf" type="time" value={pForm.phone_free_until} onChange={(e) => setPForm({ ...pForm, phone_free_until: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_sleep">Sleep target (P2)</Label>
                  <Input id="s_sleep" type="time" value={pForm.sleep_time} onChange={(e) => setPForm({ ...pForm, sleep_time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_pspc">Pre-sleep phone cutoff</Label>
                  <Input id="s_pspc" type="time" value={pForm.pre_sleep_phone_cutoff} onChange={(e) => setPForm({ ...pForm, pre_sleep_phone_cutoff: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_bf">Breakfast by (P4)</Label>
                  <Input id="s_bf" type="time" value={pForm.breakfast_time} onChange={(e) => setPForm({ ...pForm, breakfast_time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_lu">Lunch by (P4)</Label>
                  <Input id="s_lu" type="time" value={pForm.lunch_time} onChange={(e) => setPForm({ ...pForm, lunch_time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_di">Dinner by (P4)</Label>
                  <Input id="s_di" type="time" value={pForm.dinner_time} onChange={(e) => setPForm({ ...pForm, dinner_time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_gap">Min meal gap (min)</Label>
                  <Input id="s_gap" type="number" min={60} max={720} value={pForm.min_meal_gap_minutes} onChange={(e) => setPForm({ ...pForm, min_meal_gap_minutes: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s_budget">Default monthly budget</Label>
                  <Input id="s_budget" type="number" min={0} value={pForm.default_monthly_budget} onChange={(e) => setPForm({ ...pForm, default_monthly_budget: Number(e.target.value) })} />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E5EBE5]">
                <div className="space-y-1.5">
                  <Label>S1 Full Stack (m)</Label>
                  <Input type="number" min={0} value={pForm.daily_fullstack_minutes} onChange={(e) => setPForm({ ...pForm, daily_fullstack_minutes: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label>S2 Tech (m)</Label>
                  <Input type="number" min={0} value={pForm.daily_tech_minutes} onChange={(e) => setPForm({ ...pForm, daily_tech_minutes: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label>S3 DSA Concepts (m)</Label>
                  <Input type="number" min={0} value={pForm.daily_dsa_concept_minutes} onChange={(e) => setPForm({ ...pForm, daily_dsa_concept_minutes: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label>S4 DSA Practice (m)</Label>
                  <Input type="number" min={0} value={pForm.daily_dsa_practice_minutes} onChange={(e) => setPForm({ ...pForm, daily_dsa_practice_minutes: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label>S5 Morning Med (m)</Label>
                  <Input type="number" min={0} value={pForm.daily_meditation_morning_minutes} onChange={(e) => setPForm({ ...pForm, daily_meditation_morning_minutes: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label>S5 Night Med (m)</Label>
                  <Input type="number" min={0} value={pForm.daily_meditation_night_minutes} onChange={(e) => setPForm({ ...pForm, daily_meditation_night_minutes: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label>P4 Exercise target (m)</Label>
                  <Input type="number" min={0} value={pForm.daily_exercise_minutes} onChange={(e) => setPForm({ ...pForm, daily_exercise_minutes: Number(e.target.value) })} />
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-[#DCEADF] bg-[#F4FAF5] p-4">
                <p className="text-xs font-semibold text-[#347A4D]">P3 – Private Personal Commitment</p>
                <Input value={pForm.private_commitment_title} onChange={(e) => setPForm({ ...pForm, private_commitment_title: e.target.value })} />
                <Textarea value={pForm.private_commitment_note} onChange={(e) => setPForm({ ...pForm, private_commitment_note: e.target.value })} placeholder="Private conditions (only visible to you)..." className="min-h-[68px]" />
              </div>

              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save Preferences
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === "challenge" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Active Challenge Configuration</CardTitle>
              <CardDescription>Customize name, start date, or duration anytime.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveChallenge} className="space-y-3.5 max-w-xl">
                <div className="space-y-1.5">
                  <Label>Challenge name</Label>
                  <Input value={cName} onChange={(e) => setCName(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Start date</Label>
                    <Input type="date" value={cStart} onChange={(e) => setCStart(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Duration (days)</Label>
                    <Input type="number" min={7} max={365} value={cDuration} onChange={(e) => setCDuration(Number(e.target.value))} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Description / Goal</Label>
                  <Textarea value={cDesc} onChange={(e) => setCDesc(e.target.value)} className="min-h-[68px]" />
                </div>
                <Button type="submit" disabled={savingChallenge}>
                  {savingChallenge ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Update Challenge
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-[#4F9D69]" />
                Restart Challenge (Preserves History)
              </CardTitle>
              <CardDescription>
                Starts Day 1 today while safely archiving your previous challenge, tasks, logs, and
                journal records. Nothing is deleted.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 max-w-xl">
              <Input
                placeholder="Optional accountability note / reason for restart..."
                value={restartReason}
                onChange={(e) => setRestartReason(e.target.value)}
              />
              <Button variant="outline" onClick={() => setRestartDialogOpen(true)}>
                Restart from Day 1
              </Button>
              {challengeHistory.length > 0 && (
                <div className="pt-3 space-y-1.5">
                  <p className="text-xs font-semibold text-[#586458]">Challenge history</p>
                  {challengeHistory.map((ch) => (
                    <div key={ch.id} className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3 py-2 text-xs">
                      <span>
                        <strong>{ch.name}</strong> ({ch.start_date} → {ch.end_date})
                      </span>
                      <Badge variant={ch.is_active ? "default" : "neutral"}>{ch.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "categories" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Customizable Task Categories</CardTitle>
            <CardDescription>Add your own categories alongside P1–P5 &amp; S1–S5.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddCategory} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              <Input placeholder="Code (e.g. C1)" value={catCode} onChange={(e) => setCatCode(e.target.value)} />
              <Input placeholder="Category name" value={catName} onChange={(e) => setCatName(e.target.value)} />
              <select
                value={catGroup}
                onChange={(e) => setCatGroup(e.target.value as CategoryGroupType)}
                className="h-10 rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
              >
                <option value="custom">Custom</option>
                <option value="discipline">Discipline</option>
                <option value="learning">Learning</option>
                <option value="fitness">Fitness</option>
                <option value="meditation">Meditation</option>
                <option value="personal">Personal</option>
              </select>
              <Input
                type="number"
                min={0}
                max={720}
                placeholder="Target (min)"
                value={catTarget}
                onChange={(e) => setCatTarget(Number(e.target.value))}
              />
              <Button type="submit" disabled={savingCat}>
                <Plus className="h-4 w-4" /> Add Category
              </Button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5 text-xs">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline">{cat.code}</Badge>
                      <span className="font-semibold text-[#202820]">{cat.name}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#788378] capitalize">
                      {cat.group_type} · {cat.daily_target_minutes}m target
                    </p>
                  </div>
                  {!cat.is_system && (
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={async () => {
                        await deleteTaskCategoryAction(cat.id);
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "notifications" && (
        <div className="space-y-4">
          <AlarmSoundStudio />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-[#4F9D69]" />
                Push &amp; Background Reminders
              </CardTitle>
              <CardDescription>
                Browser timers alone cannot reliably deliver reminders when the app is closed. This
                app uses Service Worker Web Push + server-side scheduled dispatch.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={handleEnableWebPush} disabled={subscribingPush}>
                  {subscribingPush ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
                  Enable Browser / Web Push
                </Button>
                <Button
                  variant="outline"
                  onClick={async () => {
                    const res = await sendTestNotificationAction();
                    if (res.ok) toast.success(res.message);
                  }}
                >
                  Send Test In-App Alert
                </Button>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant={activePushSubs.length > 0 ? "default" : "neutral"}>
                  {activePushSubs.length} active push device(s)
                </Badge>
                <Badge variant={webPushServerReady ? "default" : "warning"}>
                  {webPushServerReady
                    ? "Server VAPID keys configured"
                    : "Server VAPID keys pending in env"}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Reminder Preferences</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveNotifications} className="space-y-3">
                {[
                  { key: "in_app_enabled", label: "In-app notification center" },
                  { key: "wake_reminder", label: "Wake-up reminder" },
                  { key: "learning_reminder", label: "Learning reminders (S1–S2)" },
                  { key: "dsa_reminder", label: "DSA concepts & practice reminders (S3–S4)" },
                  { key: "meal_reminders", label: "Meal timing alerts (Breakfast / Lunch / Dinner)" },
                  { key: "exercise_reminder", label: "Gym / exercise reminder" },
                  { key: "meditation_reminder", label: "Meditation reminders (morning & night)" },
                  { key: "sleep_reminder", label: "Sleep & phone cutoff reminder" },
                  { key: "journal_reminder", label: "Daily journal reminder" },
                  { key: "finance_budget_alerts", label: "Monthly finance budget alerts" },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5"
                  >
                    <span className="text-xs sm:text-sm font-medium text-[#202820]">{item.label}</span>
                    <Switch
                      checked={Boolean(nForm[item.key as keyof typeof nForm])}
                      onCheckedChange={(v) => setNForm({ ...nForm, [item.key]: v })}
                    />
                  </div>
                ))}

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                  <div className="space-y-1.5">
                    <Label>Journal time</Label>
                    <Input type="time" value={nForm.journal_reminder_time} onChange={(e) => setNForm({ ...nForm, journal_reminder_time: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Quiet start</Label>
                    <Input type="time" value={nForm.quiet_hours_start} onChange={(e) => setNForm({ ...nForm, quiet_hours_start: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Quiet end</Label>
                    <Input type="time" value={nForm.quiet_hours_end} onChange={(e) => setNForm({ ...nForm, quiet_hours_end: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Default snooze</Label>
                    <select
                      value={nForm.default_snooze_minutes}
                      onChange={(e) => setNForm({ ...nForm, default_snooze_minutes: Number(e.target.value) })}
                      className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                    >
                      <option value={5}>5 minutes</option>
                      <option value={10}>10 minutes</option>
                      <option value={15}>15 minutes</option>
                      <option value={30}>30 minutes</option>
                    </select>
                  </div>
                </div>

                <Button type="submit" disabled={savingNotif}>
                  {savingNotif ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Save Notification Preferences
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "account" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Email &amp; Password</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 max-w-md">
              <div className="flex gap-2">
                <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                <Button
                  variant="outline"
                  onClick={async () => {
                    const res = await updateEmailAction(newEmail);
                    if (res.ok) toast.success(res.message);
                    else toast.error(res.error);
                  }}
                >
                  Update
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#E5EBE5]">
                <Input type="password" placeholder="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                <Input type="password" placeholder="Confirm password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    const res = await resetPasswordAction({
                      password: newPassword,
                      confirm_password: confirmPassword,
                    });
                    if (res.ok) {
                      toast.success(res.message);
                      setNewPassword("");
                      setConfirmPassword("");
                    } else {
                      toast.error(res.error);
                    }
                  }}
                >
                  Change Password
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const res = await forgotPasswordAction({ email });
                    if (res.ok) toast.success(res.message);
                    else toast.error(res.error);
                  }}
                >
                  Send Recovery Email
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Data Export</CardTitle>
              <CardDescription>Download your personal records anytime.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2.5">
              <Button variant="outline" asChild>
                <a href="/api/export?format=json">
                  <Download className="h-4 w-4" /> Export Full Backup (JSON)
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href="/api/export?format=finance-csv">
                  <Download className="h-4 w-4" /> Export Finance (CSV)
                </a>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-[#f0d1d1]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[#B84A4A]">
                <ShieldAlert className="h-4 w-4" />
                Danger Zone
              </CardTitle>
              <CardDescription>Sign out or permanently delete your account and all data.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2.5">
              <form action={logoutAction}>
                <Button type="submit" variant="outline">
                  Log out
                </Button>
              </form>
              <Button variant="destructiveOutline" onClick={() => setDeleteDialogOpen(true)}>
                Delete Account Permanently
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={restartDialogOpen}
        onOpenChange={setRestartDialogOpen}
        title="Restart your challenge from Day 1?"
        description="A new active challenge will begin today. Your previous challenge, task history, learning logs, journals, and finance records will remain safely preserved."
        confirmLabel="Yes, start fresh"
        onConfirm={handleRestartChallenge}
      />
      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Permanently delete your account?"
        description="This immediately removes your profile, challenges, tasks, journals, learning logs, and all finance records. This cannot be undone."
        confirmLabel="Delete permanently"
        destructive
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
}
