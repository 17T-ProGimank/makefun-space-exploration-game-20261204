// Sound: WebAudio bleeps generated in code — no audio files, no network, and
// nothing to load. A tiny synth with three voices: a blip, a chime, and a low
// thud. Mute lives on the state, so the game and the screenshots agree.

let audioCtx = null;

function ctx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type, gain, when = 0) {
  const ac = ctx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ac.currentTime + when);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(ac.currentTime + when);
  osc.stop(ac.currentTime + when + dur + 0.02);
}

export function playSound(state, name) {
  if (state.muted) return;
  if (name === 'scan') {
    tone(880, 0.12, 'sine', 0.12);
    tone(1320, 0.18, 'sine', 0.1, 0.08);
  } else if (name === 'dock') {
    tone(523, 0.15, 'triangle', 0.12);
    tone(659, 0.15, 'triangle', 0.12, 0.1);
    tone(784, 0.25, 'triangle', 0.12, 0.2);
  } else if (name === 'coin') {
    tone(1046, 0.1, 'square', 0.06);
    tone(1568, 0.14, 'square', 0.05, 0.07);
  } else if (name === 'thud') {
    tone(120, 0.2, 'sine', 0.18);
  } else if (name === 'warp') {
    tone(220, 0.4, 'sawtooth', 0.08);
    tone(880, 0.4, 'sine', 0.08, 0.15);
  } else if (name === 'ping') {
    tone(1568, 0.3, 'sine', 0.1);
  } else if (name === 'alarm') {
    tone(440, 0.15, 'square', 0.07);
    tone(440, 0.15, 'square', 0.07, 0.2);
  }
}
