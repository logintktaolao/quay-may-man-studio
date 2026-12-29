let audioCtx: AudioContext | null = null;
let enabled = true;
let lastScratchAt = 0;

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

function getCtx(): AudioContext | null {
  if (!enabled) return null;
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.14,
  delay = 0,
  endFreq?: number
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTick(pitchFactor = 1): void {
  tone(640 * pitchFactor, 0.045, 'triangle', 0.09, 0, 220);
}

export function playSlotStop(index: number): void {
  const base = 360 + index * 58;
  tone(base, 0.11, 'square', 0.075, 0, base * 1.15);
  tone(base * 1.5, 0.14, 'triangle', 0.09, 0.03);
}

export function playFlip(): void {
  tone(320, 0.09, 'sine', 0.08, 0, 580);
}

export function playEnvelopeOpen(): void {
  tone(440, 0.12, 'triangle', 0.11, 0, 660);
  tone(660, 0.2, 'sine', 0.12, 0.07, 990);
}

export function playScratch(): void {
  const now = performance.now();
  if (now - lastScratchAt < 75) return;
  lastScratchAt = now;
  const ctx = getCtx();
  if (!ctx) return;
  const bufferSize = Math.floor(ctx.sampleRate * 0.045);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * 0.35;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  const gain = ctx.createGain();
  gain.gain.value = 0.08;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

export function playWhistle(): void {
  tone(780, 0.16, 'sine', 0.11, 0, 820);
  tone(1040, 0.28, 'sine', 0.12, 0.16, 1180);
}

export function playFanfare(grand = false): void {
  const notes = grand
    ? [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5]
    : [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    const start = idx * 0.09;
    tone(n, idx === notes.length - 1 ? 0.55 : 0.22, 'triangle', 0.14, start);
    if (grand) {
      tone(n / 2, 0.35, 'sine', 0.08, start);
    }
  });
}
