// ================= SUARA (Web Audio, dibuat dari kode) =================
let AC = null, master = null, musicBus = null, sfxBus = null;
let engineOsc = null, engineGain = null, skidGain = null, noiseBuf = null;
let muted = false, musicTimer = null, nextT = 0, stepN = 0;
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const STEP16 = 60 / 124 / 4;

let engineOsc2 = null, engineSub = null, engineLp = null, echo = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  AC = new (window.AudioContext || window.webkitAudioContext)();
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(AC.destination);
  master = AC.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp);
  musicBus = AC.createGain(); musicBus.gain.value = 0.4; musicBus.connect(master);
  sfxBus = AC.createGain(); sfxBus.gain.value = 0.55; sfxBus.connect(master);

  // Gema untuk melodi
  echo = AC.createDelay(1); echo.delayTime.value = STEP16 * 3;
  const fb = AC.createGain(); fb.gain.value = 0.3;
  const wet = AC.createGain(); wet.gain.value = 0.35;
  echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(musicBus);

  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  // Mesin: dua osilator sedikit detune + sub, lewat low-pass
  engineLp = AC.createBiquadFilter(); engineLp.type = 'lowpass'; engineLp.frequency.value = 400; engineLp.Q.value = 3;
  engineGain = AC.createGain(); engineGain.gain.value = 0;
  engineLp.connect(engineGain); engineGain.connect(sfxBus);
  const osc = (type, vol) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; g.gain.value = vol; o.connect(g); g.connect(engineLp); o.start(); return o;
  };
  engineOsc = osc('sawtooth', 0.5); engineOsc2 = osc('square', 0.22); engineSub = osc('triangle', 0.9);

  const skidSrc = AC.createBufferSource(); skidSrc.buffer = noiseBuf; skidSrc.loop = true;
  const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 4;
  skidGain = AC.createGain(); skidGain.gain.value = 0;
  skidSrc.connect(bp); bp.connect(skidGain); skidGain.connect(sfxBus); skidSrc.start();

  nextT = AC.currentTime + 0.1;
  if (!musicTimer) musicTimer = setInterval(scheduleMusic, 25);
}

function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

function note(freq, dur, type, vol, t, bus) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + dur + 0.05);
}

// Nada synth halus: dua osilator detune + filter + attack/release
function synth(m, dur, type, vol, t, cutoff, send) {
  const f = AC.createBiquadFilter(), g = AC.createGain();
  f.type = 'lowpass'; f.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.setTargetAtTime(0.0001, t + dur * 0.6, dur * 0.18);
  f.connect(g); g.connect(musicBus);
  if (send) g.connect(echo);
  for (const det of [-7, 7]) {
    const o = AC.createOscillator();
    o.type = type; o.frequency.value = mtof(m); o.detune.value = det;
    o.connect(f); o.start(t); o.stop(t + dur + 0.2);
  }
}
function drumNoise(t, vol, type, freq, dur) {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(musicBus);
  s.start(t, Math.random() * 0.5, dur + 0.02);
}

// Melodi original 8 birama (nada MIDI per 1/8, 0 = diam)
const LEAD = [
  76,0,76,74,72,0,69,72,  77,0,76,72,69,0,72,0,  79,0,76,72,76,79,81,0,  79,0,74,0,71,74,76,0,
  81,0,79,76,72,0,76,0,   77,79,81,0,77,0,72,0,  76,0,79,0,84,0,79,76,   74,0,71,74,79,0,0,0
];
function scheduleMusic() {
  if (!AC) return;
  if (nextT < AC.currentTime) nextT = AC.currentTime + 0.05;
  while (nextT < AC.currentTime + 0.15) {
    const s = stepN, chord = CHORDS[Math.floor(s / 16) % 4], s16 = s % 16, t = nextT;
    if (s16 === 0) chord.forEach(n => synth(n, STEP16 * 15, 'sawtooth', 0.035, t, 1100));
    if (s16 % 4 === 0) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.22);
    }
    if (s16 === 4 || s16 === 12) drumNoise(t, 0.3, 'bandpass', 1800, 0.16);
    drumNoise(t, s16 % 4 === 2 ? 0.12 : 0.035, 'highpass', 8000, 0.04);
    if (s16 % 2 === 0) {
      synth(chord[0] - (s16 % 4 ? 12 : 24), STEP16 * 1.7, 'sawtooth', 0.16, t, 500);
      const n = LEAD[(s / 2) % LEAD.length];
      if (n) synth(n, STEP16 * 2.2, 'square', 0.06, t, 2600, true);
    }
    nextT += STEP16;
    stepN++;
  }
}

function tone(f, dur, type, vol, slide, when = 0) {
  if (!AC) return;
  const t = AC.currentTime + when;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
}
function noiseFx(dur, vol, freq) {
  if (!AC) return;
  const t = AC.currentTime;
  const s = AC.createBufferSource(), bp = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.8;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(bp); bp.connect(g); g.connect(sfxBus); s.start(t, 0, dur + 0.05);
}
const sfxCount = (n, go) => tone(go ? 880 : 440, go ? 0.4 : 0.15, 'square', 0.18);
const sfxPickup = () => tone(660, 0.14, 'triangle', 0.25, 990);
const sfxBoost = () => { tone(300, 0.4, 'sawtooth', 0.15, 900); noiseFx(0.35, 0.2, 2500); };
const sfxMini = tier => tone(tier === 2 ? 1000 : 700, 0.15, 'square', 0.12);
const sfxHit = () => { noiseFx(0.35, 0.45, 900); tone(200, 0.3, 'sawtooth', 0.2, 70); };
const sfxDrop = () => tone(520, 0.12, 'triangle', 0.18, 260);
const sfxMissile = () => tone(260, 0.5, 'sawtooth', 0.14, 1200);
function sfxFinish() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'square', 0.16, 0, i * 0.12)); }

function setMute(on) {
  muted = on;
  if (master && AC) master.gain.setTargetAtTime(on ? 0 : 0.8, AC.currentTime, 0.05);
  const label = 'SUARA: ' + (on ? 'OFF' : 'ON');
  $('soundBtn').textContent = label;
  $('ovSound').textContent = label.replace('SUARA', 'Suara');
}

