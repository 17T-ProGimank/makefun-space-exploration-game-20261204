// Sound for EMBERWAKE: tiny WebAudio bleeps generated in code — no audio files,
// no network, and silent until the player first interacts with the page.

let audioCtx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureAudio() {
  if (audioCtx) return audioCtx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

export function beep(freq, dur, type, vol) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Audio is decoration; a failure never stops the game.
  }
}

export function soundScan() { beep(880, 0.18, 'sine', 0.09); setTimeout(() => beep(1320, 0.22, 'sine', 0.07), 90); }
export function soundThrust() { beep(120, 0.08, 'sawtooth', 0.03); }
export function soundSalvage() { beep(520, 0.12, 'triangle', 0.09); setTimeout(() => beep(660, 0.14, 'triangle', 0.08), 80); }
export function soundBeacon() { beep(1046, 0.25, 'sine', 0.09); setTimeout(() => beep(1568, 0.3, 'sine', 0.06), 120); }
export function soundRelic() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'sine', 0.08), i * 110)); }
export function soundStorm() { beep(180, 0.3, 'sawtooth', 0.05); }
export function soundDock() { beep(392, 0.15, 'triangle', 0.08); setTimeout(() => beep(523, 0.2, 'triangle', 0.08), 100); }
export function soundFile() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'triangle', 0.08), i * 120)); }
export function soundError() { beep(160, 0.15, 'square', 0.05); }
