"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Play, Square, Trash2, Upload, Volume2 } from "lucide-react";
import { toast } from "sonner";
import {
  BUILT_IN_ALARMS,
  deleteCustomAlarm,
  listCustomAlarms,
  loadAlarmPreferences,
  playSelectedAlarm,
  saveAlarmPreferences,
  saveCustomAlarmFile,
  stopAlarm,
  subscribeAlarmState,
  type AlarmPreferences,
  type CustomAlarmMeta,
} from "@/lib/alarm-sounds";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AlarmSoundStudio() {
  const [prefs, setPrefs] = useState<AlarmPreferences>(() => loadAlarmPreferences());
  const [customSounds, setCustomSounds] = useState<CustomAlarmMeta[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    listCustomAlarms().then((rows) => {
      if (active) setCustomSounds(rows);
    });
    const unsub = subscribeAlarmState((st) => {
      if (!st.ringing) {
        setPlayingId((curr) => (curr === "test-loop" ? null : curr));
      }
    });
    return () => {
      active = false;
      unsub();
      stopAlarm();
    };
  }, []);

  function updatePrefs(patch: Partial<AlarmPreferences>) {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveAlarmPreferences(next);
      return next;
    });
  }

  async function handlePreview(id: string) {
    if (playingId === id) {
      stopAlarm();
      setPlayingId(null);
      return;
    }
    setPlayingId(id);
    const ok = await playSelectedAlarm({
      idOverride: id,
      volumeOverride: prefs.volume,
      loop: false,
    });
    if (!ok) {
      setPlayingId(null);
      toast.error("Tap anywhere on the page once to allow browser audio playback.");
      return;
    }
    window.setTimeout(() => {
      setPlayingId((curr) => (curr === id ? null : curr));
    }, 3000);
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const saved = await saveCustomAlarmFile(file);
      const updatedList = await listCustomAlarms();
      setCustomSounds(updatedList);
      updatePrefs({ selectedId: `custom:${saved.id}` });
      toast.success(`"${saved.name}" saved permanently on this device!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save audio file.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleDeleteCustom(id: string, name: string) {
    await deleteCustomAlarm(id);
    const updatedList = await listCustomAlarms();
    setCustomSounds(updatedList);
    if (prefs.selectedId === `custom:${id}`) {
      updatePrefs({ selectedId: "morning-breeze" });
    }
    if (playingId === `custom:${id}`) {
      stopAlarm();
      setPlayingId(null);
    }
    toast.success(`Removed "${name}".`);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Volume2 className="h-4 w-4 text-[#4F9D69]" />
            Alarm &amp; Reminder Sounds (Saved Locally)
          </CardTitle>
          <CardDescription>
            Pick from 5 copyright-free built-in tones OR upload your own MP3/WAV/M4A/OGG. Custom
            sounds are stored permanently on this device via IndexedDB — no server upload needed.
          </CardDescription>
        </div>
        {playingId && (
          <Button
            variant="destructiveOutline"
            size="sm"
            onClick={() => {
              stopAlarm();
              setPlayingId(null);
            }}
          >
            <Square className="h-3.5 w-3.5" />
            Stop
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Built-in 5 Copyright-Free Alarms */}
        <div className="space-y-2">
          <Label>Built-in Free Alarms (Works Offline, Copyright-Free)</Label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {BUILT_IN_ALARMS.map((alarm) => {
              const selected = prefs.selectedId === alarm.id;
              const isPlaying = playingId === alarm.id;
              return (
                <div
                  key={alarm.id}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition-colors ${
                    selected ? "border-[#4F9D69] bg-[#EAF5EC]/70" : "border-[#E5EBE5] bg-[#FAFCFA]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => updatePrefs({ selectedId: alarm.id })}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#202820]">{alarm.name}</span>
                      <Badge variant={selected ? "default" : "outline"} className="text-[10px]">
                        {alarm.tag}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-[#667266] leading-snug">
                      {alarm.description}
                    </p>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="iconSm"
                      onClick={() => handlePreview(alarm.id)}
                      aria-label={`Preview ${alarm.name}`}
                    >
                      {isPlaying ? (
                        <Square className="h-3.5 w-3.5 text-[#347A4D]" />
                      ) : (
                        <Play className="h-3.5 w-3.5 text-[#347A4D]" />
                      )}
                    </Button>
                    {selected && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#4F9D69] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Custom Local Upload */}
        <div className="space-y-2.5 pt-3 border-t border-[#E5EBE5]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Label>Your Custom Alarm Sounds (Local Device Storage)</Label>
              <p className="text-[11px] text-[#788378] mt-0.5">
                Supports MP3, WAV, M4A, OGG, AAC (max 15 MB). Stored permanently in this browser.
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
                onChange={handleUpload}
                className="hidden"
                id="custom_alarm_upload"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Saving..." : "Upload Audio"}
              </Button>
            </div>
          </div>

          {customSounds.length > 0 && (
            <div className="space-y-2">
              {customSounds.map((sound) => {
                const fullId = `custom:${sound.id}`;
                const selected = prefs.selectedId === fullId;
                const isPlaying = playingId === fullId;
                return (
                  <div
                    key={sound.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                      selected ? "border-[#4F9D69] bg-[#EAF5EC]/70" : "border-[#E5EBE5] bg-white"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => updatePrefs({ selectedId: fullId })}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="font-semibold text-[#202820] truncate">{sound.name}</p>
                      <p className="text-[11px] text-[#788378] tabular-nums">
                        Custom · {formatFileSize(sound.sizeBytes)}
                      </p>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="iconSm"
                        onClick={() => handlePreview(fullId)}
                        aria-label={`Play ${sound.name}`}
                      >
                        {isPlaying ? (
                          <Square className="h-3.5 w-3.5 text-[#347A4D]" />
                        ) : (
                          <Play className="h-3.5 w-3.5 text-[#347A4D]" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="iconSm"
                        onClick={() => handleDeleteCustom(sound.id, sound.name)}
                        aria-label={`Delete ${sound.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                      </Button>
                      {selected && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#4F9D69] text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Volume & Playback Options */}
        <div className="space-y-3 pt-3 border-t border-[#E5EBE5]">
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="alarm_volume" className="shrink-0">
              Volume ({Math.round(prefs.volume * 100)}%)
            </Label>
            <input
              id="alarm_volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.volume}
              onChange={(e) => updatePrefs({ volume: Number(e.target.value) })}
              className="flex-1 accent-[#4F9D69]"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (playingId === "test-loop") {
                  stopAlarm();
                  setPlayingId(null);
                  return;
                }
                setPlayingId("test-loop");
                void playSelectedAlarm({
                  idOverride: prefs.selectedId,
                  volumeOverride: prefs.volume,
                  loop: true,
                  maxDurationMs: 60_000,
                  label: "Alarm Test (1 min max)",
                }).then((ok) => {
                  if (!ok) {
                    setPlayingId(null);
                    toast.error("Tap anywhere once to enable browser audio playback.");
                  }
                });
              }}
            >
              {playingId === "test-loop" ? "Mute Test" : "Test Alarm"}
            </Button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5">
            <span className="text-xs font-medium text-[#202820]">
              Ring selected alarm when Focus Timer finishes
            </span>
            <Switch
              checked={prefs.enabledForTimer}
              onCheckedChange={(v) => updatePrefs({ enabledForTimer: v })}
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5">
            <span className="text-xs font-medium text-[#202820]">
              Ring alarm for due task reminders (while app tab is open)
            </span>
            <Switch
              checked={prefs.enabledForReminders}
              onCheckedChange={(v) => updatePrefs({ enabledForReminders: v })}
            />
          </div>

          <p className="text-[11px] text-[#788378] leading-relaxed">
            Alarms ring continuously until you tap <strong>Mute</strong>, and auto-stop after{" "}
            <strong>1 minute</strong> if untouched. When the browser is completely closed, OS push
            alerts use your device&apos;s default notification sound (browser security restriction).
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
