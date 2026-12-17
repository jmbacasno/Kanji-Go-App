let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay resume errors
    });
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  peakGain: number
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freqEnd),
      now + durationSec
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playCorrectSound(enabled: boolean = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Warm ascending two-note chime (C5 -> G5)
  scheduleTone(ctx, 523.25, 523.25, 0, 0.12, 'sine', 0.14);
  scheduleTone(ctx, 783.99, 783.99, 0.08, 0.22, 'triangle', 0.13);
}

export function playIncorrectSound(enabled: boolean = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Soft muted low woodblock tap
  scheduleTone(ctx, 220, 150, 0, 0.18, 'triangle', 0.14);
}

export function playStrokeMatchSound(enabled: boolean = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Crisp brush/snap click
  scheduleTone(ctx, 640, 740, 0, 0.075, 'sine', 0.09);
}

export function playQuizCompleteSound(enabled: boolean = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Gentle ascending major arpeggio (C5 -> E5 -> G5 -> C6)
  scheduleTone(ctx, 523.25, 523.25, 0, 0.14, 'sine', 0.12);
  scheduleTone(ctx, 659.25, 659.25, 0.09, 0.14, 'sine', 0.12);
  scheduleTone(ctx, 783.99, 783.99, 0.18, 0.16, 'sine', 0.13);
  scheduleTone(ctx, 1046.5, 1046.5, 0.27, 0.34, 'triangle', 0.14);
}
