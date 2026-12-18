// Emberfall Court — synthesised sound. Every effect is a few oscillators
// and a noise burst shaped by envelopes; there are no audio files.
// Browsers require a user gesture before audio, so the context is
// created lazily on the first interaction and `muted` is honoured.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.16, slide = null, delay = 0 } = {}) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.12, delay = 0, lowpass = 2400 } = {}) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw() { noise(0.09, { gain: 0.05, lowpass: 5200 }); },
  play() { tone(196, 0.16, { type: 'triangle', gain: 0.18 }); noise(0.08, { gain: 0.06 }); },
  spell() { tone(660, 0.3, { type: 'sine', slide: 1320, gain: 0.12 }); tone(990, 0.34, { delay: 0.06, gain: 0.08 }); },
  attack() { noise(0.14, { gain: 0.14, lowpass: 1600 }); tone(120, 0.16, { type: 'square', gain: 0.07, slide: 60 }); },
  hurt() { tone(220, 0.18, { type: 'sawtooth', gain: 0.08, slide: 110 }); },
  death() { tone(330, 0.4, { type: 'triangle', gain: 0.13, slide: 55 }); noise(0.25, { gain: 0.08, lowpass: 900 }); },
  heal() { tone(523, 0.28, { gain: 0.1 }); tone(784, 0.36, { delay: 0.09, gain: 0.1 }); },
  ward() { tone(1180, 0.22, { type: 'triangle', gain: 0.12, slide: 880 }); },
  turn() { tone(392, 0.14, { type: 'triangle', gain: 0.1 }); tone(587, 0.2, { delay: 0.08, type: 'triangle', gain: 0.1 }); },
  error() { tone(160, 0.16, { type: 'square', gain: 0.06 }); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, { delay: i * 0.14, type: 'triangle', gain: 0.15 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, { delay: i * 0.17, type: 'triangle', gain: 0.14 })); },
  click() { tone(740, 0.06, { type: 'triangle', gain: 0.06 }); },
};
