export type BuiltInAlarmId =
  | "morning-breeze"
  | "classic-bell"
  | "digital-beep"
  | "sunrise-piano"
  | "focus-ping";

export interface BuiltInAlarmMeta {
  id: BuiltInAlarmId;
  name: string;
  tag: string;
  description: string;
}

export interface CustomAlarmMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface AlarmPreferences {
  selectedId: string; // BuiltInAlarmId or "custom:<id>"
  volume: number; // 0 to 1
  loop: boolean;
  enabledForTimer: boolean;
  enabledForReminders: boolean;
}

export const BUILT_IN_ALARMS: BuiltInAlarmMeta[] = [
  {
    id: "morning-breeze",
    name: "Morning Breeze",
    tag: "Calm Wake-up",
    description: "Gentle ascending chime triad ideal for mornings & meditation.",
  },
  {
    id: "classic-bell",
    name: "Classic Alarm Bell",
    tag: "Loud & Clear",
    description: "Unmistakable retro twin-bell ring that cuts through sleep.",
  },
  {
    id: "digital-beep",
    name: "Digital Pulse Beep",
    tag: "Popular",
    description: "Crisp rhythmic smartphone-style beep-beep-beep cadence.",
  },
  {
    id: "sunrise-piano",
    name: "Sunrise Harmony",
    tag: "Smooth",
    description: "Warm soft major-9th arpeggio designed for peaceful starts.",
  },
  {
    id: "focus-ping",
    name: "Zen Crystal Ping",
    tag: "Focus & Study",
    description: "Clean resonance bell ping for task reminders & study blocks.",
  },
];

const PREFS_KEY = "cm90_alarm_prefs";
const DB_NAME = "cm90_alarms_db";
const DB_VERSION = 1;
const STORE_NAME = "custom_sounds";
const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB

export const DEFAULT_ALARM_PREFS: AlarmPreferences = {
  selectedId: "morning-breeze",
  volume: 0.75,
  loop: true,
  enabledForTimer: true,
  enabledForReminders: true,
};

export function loadAlarmPreferences(): AlarmPreferences {
  if (typeof window === "undefined") return DEFAULT_ALARM_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_ALARM_PREFS;
    const parsed = JSON.parse(raw) as Partial<AlarmPreferences>;
    return {
      selectedId: typeof parsed.selectedId === "string" ? parsed.selectedId : DEFAULT_ALARM_PREFS.selectedId,
      volume:
        typeof parsed.volume === "number" && parsed.volume >= 0 && parsed.volume <= 1
          ? parsed.volume
          : DEFAULT_ALARM_PREFS.volume,
      loop: typeof parsed.loop === "boolean" ? parsed.loop : DEFAULT_ALARM_PREFS.loop,
      enabledForTimer:
        typeof parsed.enabledForTimer === "boolean"
          ? parsed.enabledForTimer
          : DEFAULT_ALARM_PREFS.enabledForTimer,
      enabledForReminders:
        typeof parsed.enabledForReminders === "boolean"
          ? parsed.enabledForReminders
          : DEFAULT_ALARM_PREFS.enabledForReminders,
    };
  } catch {
    return DEFAULT_ALARM_PREFS;
  }
}

export function saveAlarmPreferences(prefs: AlarmPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

// ============================================================================
// IndexedDB Storage for Permanent Local Custom Alarms
// ============================================================================
interface StoredCustomAlarm extends CustomAlarmMeta {
  blob: Blob;
}

function openAlarmDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open local alarm storage."));
  });
}

export async function saveCustomAlarmFile(file: File, displayName?: string): Promise<CustomAlarmMeta> {
  const validMime =
    file.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|aac|webm)$/i.test(file.name);
  if (!validMime) {
    throw new Error("Please select an audio file (MP3, WAV, M4A, OGG, or AAC).");
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new Error("Audio file is too large. Please choose a file under 15 MB.");
  }

  const db = await openAlarmDb();
  const id =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const cleanName = (displayName || file.name.replace(/\.[^/.]+$/, "")).trim().slice(0, 60) || "Custom Alarm";

  const record: StoredCustomAlarm = {
    id,
    name: cleanName,
    mimeType: file.type || "audio/mpeg",
    sizeBytes: file.size,
    createdAt: new Date().toISOString(),
    blob: file,
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save alarm locally."));
  });

  return {
    id: record.id,
    name: record.name,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt,
  };
}

export async function listCustomAlarms(): Promise<CustomAlarmMeta[]> {
  try {
    const db = await openAlarmDb();
    return await new Promise<CustomAlarmMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredCustomAlarm[]) ?? [];
        resolve(
          rows
            .map(({ id, name, mimeType, sizeBytes, createdAt }) => ({
              id,
              name,
              mimeType,
              sizeBytes,
              createdAt,
            }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getCustomAlarmBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openAlarmDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => {
        const row = req.result as StoredCustomAlarm | undefined;
        resolve(row?.blob ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteCustomAlarm(id: string): Promise<void> {
  const db = await openAlarmDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ============================================================================
// Web Audio API Synthesizers (100% Original & Copyright-Free, Works Offline)
// ============================================================================
export interface AlarmRingingState {
  ringing: boolean;
  label: string;
  endsAt: number | null;
}

const DEFAULT_MAX_RING_MS = 60_000; // 1 minute auto-stop if not muted manually

let activeAudioCtx: AudioContext | null = null;
let activeLoopTimer: number | null = null;
let activeAutoStopTimer: number | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let ringingState: AlarmRingingState = { ringing: false, label: "", endsAt: null };
const stateListeners = new Set<(state: AlarmRingingState) => void>();

function emitState(next: AlarmRingingState) {
  ringingState = next;
  for (const listener of stateListeners) {
    listener(next);
  }
}

export function getAlarmRingingState(): AlarmRingingState {
  return ringingState;
}

export function subscribeAlarmState(listener: (state: AlarmRingingState) => void): () => void {
  stateListeners.add(listener);
  listener(ringingState);
  return () => {
    stateListeners.delete(listener);
  };
}

export function stopAlarm(): void {
  if (activeAutoStopTimer !== null) {
    window.clearTimeout(activeAutoStopTimer);
    activeAutoStopTimer = null;
  }
  if (activeLoopTimer !== null) {
    window.clearInterval(activeLoopTimer);
    activeLoopTimer = null;
  }
  if (activeAudioCtx) {
    activeAudioCtx.close().catch(() => undefined);
    activeAudioCtx = null;
  }
  if (activeHtmlAudio) {
    activeHtmlAudio.pause();
    activeHtmlAudio.currentTime = 0;
    activeHtmlAudio = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
  if (ringingState.ringing) {
    emitState({ ringing: false, label: "", endsAt: null });
  }
}

function scheduleTone(
  ctx: AudioContext,
  master: GainNode,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = "sine",
  gainPeak = 0.5
) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), ctx.currentTime + startOffset + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
  osc.connect(g);
  g.connect(master);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.04);
}

function triggerBuiltInPattern(id: BuiltInAlarmId, ctx: AudioContext, master: GainNode): number {
  switch (id) {
    case "morning-breeze":
      scheduleTone(ctx, master, 523.25, 0.0, 0.45, "sine", 0.45); // C5
      scheduleTone(ctx, master, 659.25, 0.22, 0.45, "sine", 0.45); // E5
      scheduleTone(ctx, master, 783.99, 0.44, 0.65, "sine", 0.5); // G5
      scheduleTone(ctx, master, 1046.5, 0.68, 0.9, "triangle", 0.35); // C6
      return 2400;

    case "classic-bell": {
      for (let i = 0; i < 6; i++) {
        scheduleTone(ctx, master, 1180, i * 0.14, 0.1, "square", 0.25);
        scheduleTone(ctx, master, 1520, i * 0.14 + 0.06, 0.09, "triangle", 0.28);
      }
      return 1800;
    }

    case "digital-beep":
      scheduleTone(ctx, master, 980, 0.0, 0.12, "square", 0.25);
      scheduleTone(ctx, master, 980, 0.18, 0.12, "square", 0.25);
      scheduleTone(ctx, master, 980, 0.36, 0.12, "square", 0.25);
      scheduleTone(ctx, master, 1240, 0.54, 0.18, "square", 0.28);
      return 1500;

    case "sunrise-piano":
      scheduleTone(ctx, master, 261.63, 0.0, 1.4, "triangle", 0.38); // C4
      scheduleTone(ctx, master, 329.63, 0.18, 1.3, "sine", 0.34); // E4
      scheduleTone(ctx, master, 392.0, 0.36, 1.25, "sine", 0.34); // G4
      scheduleTone(ctx, master, 493.88, 0.54, 1.2, "sine", 0.3); // B4
      scheduleTone(ctx, master, 587.33, 0.72, 1.35, "sine", 0.32); // D5
      return 2800;

    case "focus-ping":
    default:
      scheduleTone(ctx, master, 880, 0.0, 1.2, "sine", 0.48); // A5
      scheduleTone(ctx, master, 1760, 0.0, 0.6, "sine", 0.22); // harmonic overtone
      return 2200;
  }
}

export async function playSelectedAlarm(options?: {
  idOverride?: string;
  volumeOverride?: number;
  loop?: boolean;
  maxDurationMs?: number;
  label?: string;
}): Promise<boolean> {
  if (typeof window === "undefined") return false;
  stopAlarm();

  const prefs = loadAlarmPreferences();
  const id = options?.idOverride ?? prefs.selectedId;
  const volume = Math.max(0, Math.min(1, options?.volumeOverride ?? prefs.volume));
  const shouldLoop = options?.loop ?? false;
  const maxMs = shouldLoop ? (options?.maxDurationMs ?? DEFAULT_MAX_RING_MS) : 0;
  const label = options?.label ?? "Alarm ringing";

  if (id.startsWith("custom:")) {
    const customId = id.slice("custom:".length);
    const blob = await getCustomAlarmBlob(customId);
    if (blob) {
      const url = URL.createObjectURL(blob);
      activeObjectUrl = url;
      const audio = new Audio(url);
      audio.volume = volume;
      audio.loop = shouldLoop;
      activeHtmlAudio = audio;
      audio.onended = () => {
        if (!shouldLoop) stopAlarm();
      };
      try {
        await audio.play();
        if (shouldLoop) {
          emitState({ ringing: true, label, endsAt: Date.now() + maxMs });
          activeAutoStopTimer = window.setTimeout(() => stopAlarm(), maxMs);
        }
        return true;
      } catch {
        stopAlarm();
        return false;
      }
    }
  }

  // Built-in Web Audio synth fallback/playback
  const builtInId = (
    BUILT_IN_ALARMS.some((a) => a.id === id) ? id : "morning-breeze"
  ) as BuiltInAlarmId;

  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return false;

  const ctx = new AudioCtx();
  activeAudioCtx = ctx;
  const master = ctx.createGain();
  master.gain.setValueAtTime(volume, ctx.currentTime);
  master.connect(ctx.destination);

  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    const intervalMs = triggerBuiltInPattern(builtInId, ctx, master);
    if (shouldLoop) {
      emitState({ ringing: true, label, endsAt: Date.now() + maxMs });
      activeLoopTimer = window.setInterval(() => {
        if (!activeAudioCtx) return;
        triggerBuiltInPattern(builtInId, activeAudioCtx, master);
      }, intervalMs);
      activeAutoStopTimer = window.setTimeout(() => stopAlarm(), maxMs);
    } else {
      activeAutoStopTimer = window.setTimeout(() => {
        if (activeAudioCtx === ctx) stopAlarm();
      }, intervalMs + 400);
    }
    return true;
  } catch {
    stopAlarm();
    return false;
  }
}
