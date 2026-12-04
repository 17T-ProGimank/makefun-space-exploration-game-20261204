// Tiny WebAudio bleeps, generated in code — no audio files. The context is created
// on the first user gesture, so a silent page load never asks the browser for sound.

export function createSound() {
  let context = null;
  let muted = false;
  let hum = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  /** Arm the audio on a gesture (a key press or a click). */
  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function blip(frequency, duration, type, gainValue, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type ?? 'sine';
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(gainValue ?? 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  function scanPing() {
    blip(880, 0.5, 'sine', 0.09, 1760);
  }

  function discoveryChime() {
    blip(523, 0.22, 'triangle', 0.1);
    setTimeout(() => blip(659, 0.22, 'triangle', 0.1), 90);
    setTimeout(() => blip(784, 0.4, 'triangle', 0.1), 180);
  }

  function dockClunk() {
    blip(180, 0.18, 'square', 0.06, 90);
  }

  function alarm() {
    blip(220, 0.3, 'sawtooth', 0.06, 160);
  }

  /** A low engine hum while thrusting; call with true/false each frame. */
  function setThrust(on) {
    const ctx = ensure();
    if (ctx === null) return;
    if (on && hum === null) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'sawtooth';
      oscillator.frequency.value = 52;
      gain.gain.value = 0.035;
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start();
      hum = { oscillator, gain };
    } else if (!on && hum !== null) {
      try {
        hum.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        hum.oscillator.stop(ctx.currentTime + 0.1);
      } catch {
        // The hum was already stopped; nothing to silence.
      }
      hum = null;
    }
  }

  function toggleMute() {
    muted = !muted;
    if (muted) setThrust(false);
    return muted;
  }

  return { unlock, scanPing, discoveryChime, dockClunk, alarm, setThrust, toggleMute };
}
