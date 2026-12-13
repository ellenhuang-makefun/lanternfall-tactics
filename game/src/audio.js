// Synthesized sound effects: no audio files, everything is WebAudio oscillators and noise.

let audioCtx = null;
let muted = false;

function setMuted(value) { muted = value; }
function isMuted() { return muted; }

function ensureContext() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, delay = 0, lowpass = 1200) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { noiseBurst(0.08, 0.03, 0, 600); },
  slash() { noiseBurst(0.16, 0.12, 0, 3200); tone(320, 0.12, 'sawtooth', 0.04, 90); },
  bow() { tone(900, 0.14, 'triangle', 0.07, 300); noiseBurst(0.1, 0.05, 0.02, 2400); },
  fire() { noiseBurst(0.4, 0.16, 0, 900); tone(140, 0.35, 'sawtooth', 0.06, 55); },
  heal() { tone(523, 0.18, 'sine', 0.08); tone(784, 0.24, 'sine', 0.08, null, 0.1); },
  hurt() { tone(180, 0.14, 'square', 0.06, 110); },
  miss() { noiseBurst(0.12, 0.05, 0, 2000); },
  death() { tone(300, 0.4, 'triangle', 0.1, 60); },
  howl() { tone(392, 0.5, 'sawtooth', 0.05, 587); tone(587, 0.6, 'sawtooth', 0.05, 440, 0.35); },
  village() { tone(98, 0.3, 'square', 0.1); noiseBurst(0.25, 0.12, 0, 500); },
  turn() { tone(440, 0.1, 'triangle', 0.07); tone(587, 0.14, 'triangle', 0.07, null, 0.09); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, null, i * 0.14)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.1, null, i * 0.17)); },
};
