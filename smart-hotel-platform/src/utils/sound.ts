/**
 * Subtle Apple-like two-tone chime generated via Web Audio API.
 * Uses a singleton AudioContext resumed cleanly inside a user gesture so
 * browsers reliably allow incoming-order alerts after staff clicks Enable Sound.
 */

let sharedAudioCtx: AudioContext | null = null;
let audioUnlocked = false;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext ||
    null
  );
}

function getOrCreateContext(): AudioContext | null {
  if (sharedAudioCtx && sharedAudioCtx.state !== "closed") {
    return sharedAudioCtx;
  }
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) return null;
  try {
    sharedAudioCtx = new AudioCtx();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function isAudioUnlocked(): boolean {
  return Boolean(
    audioUnlocked && sharedAudioCtx && sharedAudioCtx.state === "running"
  );
}

function emitChimeOnContext(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const notes = [880, 1174.66]; // A5 -> D6 soft harmonic chime
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.11);

    gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.11 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.36);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.11);
    osc.stop(now + idx * 0.11 + 0.4);
  });
}

export async function unlockNotificationAudio(
  playTestChime = true
): Promise<boolean> {
  const ctx = getOrCreateContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    audioUnlocked = ctx.state === "running";
    if (audioUnlocked && playTestChime) {
      emitChimeOnContext(ctx);
    }
    return audioUnlocked;
  } catch {
    return false;
  }
}

export function playNotificationChime(): boolean {
  const ctx = getOrCreateContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      // Browser autoplay policy blocks sound until a user gesture calls unlockNotificationAudio()
      return false;
    }
    audioUnlocked = true;
    emitChimeOnContext(ctx);
    return true;
  } catch {
    return false;
  }
}
