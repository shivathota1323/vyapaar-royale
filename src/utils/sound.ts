let audioCtx: AudioContext | null = null;
let soundMuted = false;

export function setSoundMuted(muted: boolean) {
  soundMuted = muted;
}

export function isSoundMuted(): boolean {
  return soundMuted;
}

function getCtx(): AudioContext | null {
  if (soundMuted) return null;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType = 'triangle',
  delay = 0,
  vol = 0.12,
  slideTo?: number,
) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch {
    // ignore
  }
}

export function sfxDiceRoll() {
  for (let i = 0; i < 6; i += 1) {
    tone(220 + Math.random() * 260, 0.05, 'square', i * 0.055, 0.055, 110);
  }
  tone(520, 0.12, 'triangle', 0.34, 0.08, 280);
}

export function sfxBuy() {
  tone(523.25, 0.12, 'triangle', 0, 0.14);
  tone(659.25, 0.12, 'triangle', 0.08, 0.14);
  tone(783.99, 0.22, 'sine', 0.16, 0.16);
}

export function sfxRent() {
  tone(392, 0.14, 'sawtooth', 0, 0.07, 293.66);
  tone(261.63, 0.22, 'triangle', 0.1, 0.09, 196);
}

export function sfxBuild() {
  tone(320, 0.08, 'square', 0, 0.08, 480);
  tone(640, 0.18, 'triangle', 0.07, 0.12);
}

export function sfxCard() {
  tone(440, 0.09, 'sine', 0, 0.1, 720);
  tone(660, 0.15, 'triangle', 0.08, 0.12, 880);
}

export function sfxJail() {
  tone(160, 0.24, 'sawtooth', 0, 0.12, 85);
  tone(110, 0.36, 'square', 0.14, 0.09, 65);
}

export function sfxVictory() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
  notes.forEach((f, idx) => tone(f, 0.22, 'triangle', idx * 0.11, 0.14));
}

export function sfxClick() {
  tone(600, 0.045, 'sine', 0, 0.05, 420);
}

export function sfxStepHop() {
  tone(520, 0.055, 'triangle', 0, 0.055, 760);
}
