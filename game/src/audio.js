// WebAudio synth only — no audio files, nothing fetched. Every sound is a
// few oscillators shaped by an envelope, started on the first user gesture.
let ctx = null, muted = false;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slide = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}
export const sfx = {
  step() { tone(190 + Math.random() * 40, 0.05, 'triangle', 0.025); },
  bump() { tone(90, 0.09, 'square', 0.05, 0, -30); },
  shard() { tone(880, 0.14, 'sine', 0.1); tone(1318, 0.2, 'sine', 0.08, 0.06); },
  key() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, i * 0.07)); },
  gate() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, i * 0.1)); },
  moth() { tone(740, 0.3, 'sawtooth', 0.06, 0, -420); },
  flare() { tone(320, 0.45, 'sine', 0.1, 0, 700); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, i * 0.12)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.11, i * 0.16)); },
  toggleMute() { muted = !muted; return muted; }, // M key
  get muted() { return muted; },
};
