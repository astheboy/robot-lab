// 버저 소리 (Web Audio)
const FREQ = { C: 261.6, D: 293.7, E: 329.6, F: 349.2, G: 392.0, A: 440.0, B: 493.9 };
let ctx = null;

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* 소리를 못 내는 기기 */ }
}

export function beep(note, dur = 0.4) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = FREQ[note] || 440;
  g.gain.setValueAtTime(0.08, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur);
}
