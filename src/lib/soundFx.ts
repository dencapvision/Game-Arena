let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function triggerHaptic(pattern: number | number[] = 18): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported browsers
    }
  }
}

export function playTone(
  freq: number,
  durationSec = 0.12,
  type: OscillatorType = 'sine',
  volume = 0.14,
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTapSound(): void {
  playTone(540, 0.07, 'triangle', 0.1);
}

export function playCountdownTick(urgent = false): void {
  playTone(urgent ? 880 : 440, 0.08, urgent ? 'square' : 'sine', urgent ? 0.12 : 0.08);
}

export function playRevealChime(): void {
  playTone(523.25, 0.14, 'triangle', 0.14, 0);
  playTone(659.25, 0.14, 'triangle', 0.14, 0.1);
  playTone(783.99, 0.28, 'triangle', 0.16, 0.2);
}

export function playPowerUpSound(): void {
  playTone(392, 0.09, 'sawtooth', 0.09, 0);
  playTone(587.33, 0.1, 'sawtooth', 0.1, 0.07);
  playTone(880, 0.22, 'triangle', 0.13, 0.14);
}

export function playVictoryFanfare(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => {
    playTone(n, i === notes.length - 1 ? 0.55 : 0.16, 'triangle', 0.16, i * 0.13);
  });
}

export function playMelodyNotes(notes: number[]): void {
  notes.forEach((freq, i) => {
    playTone(freq, 0.32, 'triangle', 0.16, i * 0.36);
  });
}
