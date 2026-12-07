// Striker Cup — sounds, synthesized live: whistle, kick and crowd.
// One file, one job: WebAudio beeps and noise, no audio files to load.

let shared = null;

function audio() {
  if (shared) return shared;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    shared = new AC();
  } catch {
    return null;
  }
  return shared;
}

// Call from the first user gesture; browsers block sound before one.
export function unlockAudio() {
  const a = audio();
  if (a && a.state === 'suspended') a.resume().catch(() => {});
}

function beep(freq, dur, type, gain, delay) {
  const a = audio();
  if (!a) return;
  try {
    const osc = a.createOscillator();
    const vol = a.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const at = a.currentTime + (delay || 0);
    vol.gain.setValueAtTime(gain || 0.08, at);
    vol.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(vol).connect(a.destination);
    osc.start(at);
    osc.stop(at + dur);
  } catch {
    // Sound is garnish: a failure must never break the game.
  }
}

export function whistleBlast(long) {
  beep(2350, long ? 0.9 : 0.28, 'square', 0.05, 0);
  if (long) beep(2350, 0.9, 'square', 0.05, 1.0);
}

export function kickThump() {
  beep(140, 0.09, 'triangle', 0.16, 0);
}

export function crowdCheer() {
  const a = audio();
  if (!a) return;
  try {
    const len = Math.floor(a.sampleRate * 1.4);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.35;
    }
    const src = a.createBufferSource();
    src.buffer = buf;
    const filter = a.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    src.connect(filter).connect(a.destination);
    src.start();
  } catch {
    // Sound is garnish.
  }
}
