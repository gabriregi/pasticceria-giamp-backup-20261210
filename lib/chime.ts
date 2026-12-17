// Synthesised "new order" chime — no audio files required.

type WindowWithWebkit = Window & { webkitAudioContext?: typeof AudioContext };

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as WindowWithWebkit).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

/** Must be called from a user gesture once, so browsers allow playback later. */
export function unlockAudio() {
  const c = getContext();
  if (c && c.state === "suspended") void c.resume();
}

export function playChime() {
  const c = getContext();
  if (!c) return;
  if (c.state === "suspended") void c.resume();
  const now = c.currentTime;
  const master = c.createGain();
  master.gain.value = 0.22;
  master.connect(c.destination);

  // A soft three-note arpeggio (C6 – E6 – G6) with a bell-like decay.
  const notes: [number, number][] = [
    [1046.5, 0],
    [1318.5, 0.11],
    [1568.0, 0.22],
  ];
  for (const [freq, offset] of notes) {
    const t = now + offset;
    for (const [mult, level] of [
      [1, 1],
      [2.01, 0.18],
    ] as const) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.value = freq * mult;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(level, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 1.2);
    }
  }
}
