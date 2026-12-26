// ================= KONFIGURASI (boleh diubah) =================
let LAPS = 3;
let DIFF = 1, NKART = 4, MAP = 0;            // jumlah putaran
const ACC = 26;            // akselerasi
const BRK = 40;            // pengereman
const TURN = 1.9;          // kecepatan belok dasar
const PLAYER_V = 58;       // kecepatan maks pemain
const MISS_V = 90;         // kecepatan roket
const STEP = 1 / 60;       // langkah fisika tetap

const KCOL = [0xe63946, 0x2a9df4, 0xffb703, 0x8ac926];
const KNAME = ['Kamu', 'CPU 1', 'CPU 2', 'CPU 3'];
const ITEM_NAME = { turbo: 'TURBO', banana: 'PISANG', missile: 'ROKET' };

// ================= UTILITAS =================
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
const $ = id => document.getElementById(id);

// ================= RENDERER & SCENE =================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));  // batas agar ringan
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.id = 'game';
document.body.prepend(renderer.domElement);
document.addEventListener('contextmenu', e => e.preventDefault());

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fd3f7);
scene.fog = new THREE.Fog(0x8fd3f7, 180, 640);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 1200);
scene.add(new THREE.HemisphereLight(0xdfefff, 0x4b7a35, 1.3));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
sun.position.set(80, 140, 40);
scene.add(sun);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// ================= ASSET BERSAMA =================
const kBody = new THREE.BoxGeometry(2.0, 0.7, 3.0);
const kCabin = new THREE.BoxGeometry(1.3, 0.6, 1.3);
const kNose = new THREE.BoxGeometry(1.2, 0.3, 1.0);
const kWheel = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 10);
const kSeat = new THREE.SphereGeometry(0.4, 10, 8);
const kFlame = new THREE.ConeGeometry(0.45, 1.6, 8);
const wheelM = new THREE.MeshLambertMaterial({ color: 0x222222 });
const cabinM = new THREE.MeshLambertMaterial({ color: 0x222a35 });
const seatM = new THREE.MeshLambertMaterial({ color: 0xffd9a8 });
const flameM = new THREE.MeshBasicMaterial({ color: 0xffa640, transparent: true, opacity: 0.85 });

// Kotak item
const qCv = document.createElement('canvas'); qCv.width = 128; qCv.height = 128;
{
  const c = qCv.getContext('2d');
  const grd = c.createLinearGradient(0, 0, 128, 128);
  grd.addColorStop(0, '#ff6ad5'); grd.addColorStop(1, '#7b5cff');
  c.fillStyle = grd; c.fillRect(0, 0, 128, 128);
  c.fillStyle = '#fff'; c.font = 'bold 92px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('?', 64, 70);
}
const boxTex = new THREE.CanvasTexture(qCv);
const boxGeo = new THREE.BoxGeometry(2.4, 2.4, 2.4);
const boxMat = new THREE.MeshLambertMaterial({ map: boxTex, color: 0xffffff });
const boxes = [];
for (let j = 0; j < 8; j++) {
  const m = new THREE.Mesh(boxGeo, boxMat); scene.add(m);
  boxes.push({ x: 0, z: 0, active: true, t: 0, mesh: m });
}

// Pisang dan roket
const bananaG = new THREE.TorusGeometry(0.6, 0.18, 6, 12, Math.PI * 1.3);
const bananaM = new THREE.MeshLambertMaterial({ color: 0xffe14d });
const missBody = new THREE.CylinderGeometry(0.35, 0.35, 2.4, 8);
const missTip = new THREE.ConeGeometry(0.35, 0.8, 8);
const missM = new THREE.MeshLambertMaterial({ color: 0xe63946 });
const missTipM = new THREE.MeshLambertMaterial({ color: 0xffffff });

// Partikel (pool)
const pGeo = new THREE.SphereGeometry(0.4, 6, 5);
const PM = {
  white: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }),
  smoke: new THREE.MeshBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: 0.6 }),
  blue: new THREE.MeshBasicMaterial({ color: 0x4fc3ff }),
  orange: new THREE.MeshBasicMaterial({ color: 0xffa640 }),
  boom: new THREE.MeshBasicMaterial({ color: 0xffd166 })
};
const parts = [];
for (let i = 0; i < 140; i++) {
  const m = new THREE.Mesh(pGeo, PM.white);
  m.visible = false; scene.add(m);
  parts.push({ m, vx: 0, vy: 0, vz: 0, life: 0, max: 1, base: 1 });
}
let partIdx = 0;
function spawnPart(x, y, z, mat, vx, vy, vz, life, sc) {
  const p = parts[partIdx]; partIdx = (partIdx + 1) % parts.length;
  p.m.material = mat;
  p.m.position.set(x, y, z);
  p.m.scale.setScalar(sc);
  p.m.visible = true;
  p.vx = vx; p.vy = vy; p.vz = vz;
  p.life = life; p.max = life; p.base = sc;
}
function updateParts(dt) {
  for (const p of parts) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.m.visible = false; continue; }
    p.m.position.x += p.vx * dt;
    p.m.position.y += p.vy * dt;
    p.m.position.z += p.vz * dt;
    p.vy -= 4 * dt;
    p.m.scale.setScalar(p.base * (0.4 + 0.6 * p.life / p.max));
  }
}

// ================= INPUT =================
const keys = {};
const touch = {};
const inp = { thr: 0, steer: 0, drift: false };
function readInput() {
  const gas = keys.ArrowUp || keys.KeyW || touch.gas;
  const brk = keys.ArrowDown || keys.KeyS || touch.brake;
  const l = keys.ArrowLeft || keys.KeyA || touch.left;
  const r = keys.ArrowRight || keys.KeyD || touch.right;
  inp.thr = gas ? 1 : (brk ? -1 : 0);
  // Positif = belok ke kiri layar (arah +X di scene tampak di kiri kamera)
  inp.steer = (l ? 1 : 0) - (r ? 1 : 0);
  inp.drift = !!(keys.Space || touch.drift);
}
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyR' && state !== 'menu') startRace();
  if (e.code === 'KeyM') setMute(!muted);
  if ((e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') && state === 'race') useItem(player);
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; });

function bindPad(id, fn) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('on'); fn(true); });
  const off = e => { e.preventDefault(); el.classList.remove('on'); fn(false); };
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
}
bindPad('bL', v => touch.left = v);
bindPad('bR', v => touch.right = v);
bindPad('bGas', v => touch.gas = v);
bindPad('bBrake', v => touch.brake = v);
bindPad('bDrift', v => touch.drift = v);
$('bItem').addEventListener('pointerdown', e => { e.preventDefault(); if (state === 'race') useItem(player); });

// ================= KART (pemain & AI) =================
let state = 'menu', cdT = 0, lastCd = -1, goT = 0, raceT = 0, finishCount = 0;
let karts = [], player = null;
const bananas = [], missiles = [];
let best = null;
try { best = parseFloat(localStorage.getItem('tk-best-' + MAP + '-' + LAPS)) || null; } catch (e) {}

function makeKart(i) {
  const isP = i === 0;
  const idx = (M - 6 * (i + 1) + M) % M;
  const side = (i % 2 ? 1 : -1) * 3.2;
  const vis = makeVehicle(i);
  scene.add(vis.group);
  return {
    i, isP, name: KNAME[i], idx, lastIdx: idx,
    prog: -6 * (i + 1), lap: 1,
    x: px[idx] + rxs[idx] * side, z: pz[idx] + rzs[idx] * side,
    yaw: yawT[idx], vx: 0, vz: 0, f: 0, lat: 0,
    offroad: false,
    vmax: isP ? PLAYER_V : (50 + i * 1.5 + Math.random() * 2) * DIFF,
    aiLook: Math.floor(Math.random() * 5),
    aiOff: (Math.random() * 2 - 1) * 3,
    steerIn: 0,
    drifting: false, driftDir: 0, charge: 0, tier: 0,
    boostT: 0, boostMul: 1,
    stunT: 0, visSpin: 0,
    item: null, itemDelay: 0,
    smokeT: 0,
    finished: false, place: 0,
    group: vis.group, flame: vis.flame
  };
}

// Mencari titik lintasan terdekat dalam jendela kecil di sekitar hint
let gLat = 0;
function nearestIdx(x, z, hint) {
  let best = hint, bd = Infinity;
  for (let o = -30; o <= 30; o++) {
    const i = (hint + o + M) % M;
    const dx = px[i] - x, dz = pz[i] - z, d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = i; }
  }
  const dx = x - px[best], dz = z - pz[best];
  gLat = dx * rxs[best] + dz * rzs[best];   // jarak lateral dari tengah
  return best;
}

// Fisika: kecepatan maju (f) dan lateral (l) dipisah agar drift bisa dibuat
function drive(k, thr, steer, dt) {
  const sx = Math.sin(k.yaw), sz = Math.cos(k.yaw);
  let f = k.vx * sx + k.vz * sz;
  let l = k.vx * sz - k.vz * sx;
  const stunned = k.stunT > 0;
  if (stunned) { thr = 0; steer = 0; }

  const boost = k.boostT > 0 ? k.boostMul : 1;
  const top = (k.offroad ? k.vmax * 0.55 : k.vmax) * boost;
  if (thr > 0) {
    if (f < top) f += ACC * (k.boostT > 0 ? 1.4 : 1) * thr * dt;
    else f -= (f - top) * 2 * dt;
  } else if (thr < 0) {
    if (f > 0) f -= BRK * dt;
    else f = Math.max(-16, f - ACC * 0.4 * dt);
  } else {
    const fr = (k.offroad ? 16 : 5) * dt;
    if (f > 0) f = Math.max(0, f - fr); else f = Math.min(0, f + fr);
  }
  if (stunned) { const fr = 10 * dt; if (f > 0) f = Math.max(0, f - fr); else f = Math.min(0, f + fr); }

  // Kemudi (saat drift, belok dibantu arah drift)
  let s = steer;
  if (k.drifting) s = clamp(k.driftDir * 0.6 + steer * 0.6, -1, 1);
  const spd = Math.min(1, Math.abs(f) / 18);
  const rate = TURN * (k.drifting ? 1.35 : 1);
  k.yaw += s * rate * spd * (f >= 0 ? 1 : -1) * dt;

  // Grip lateral: rendah saat drift sehingga mobil meluncur
  const grip = k.drifting ? 1.6 : (k.offroad ? 4 : 8.5);
  l *= Math.exp(-grip * dt);

  const nsx = Math.sin(k.yaw), nsz = Math.cos(k.yaw);
  k.vx = f * nsx + l * nsz;
  k.vz = f * nsz - l * nsx;
  k.f = f;
  k.x += k.vx * dt;
  k.z += k.vz * dt;
}

// Setelah bergerak: posisi di lintasan, batas dinding, progres lap, finish
let finishedNow = false;
function trackKart(k) {
  const idx = nearestIdx(k.x, k.z, k.idx);
  const lat = gLat;
  k.lat = lat;
  k.offroad = Math.abs(lat) > HW;

  const LIM = HW + 2.5;   // dinding pembatas
  if (Math.abs(lat) > LIM) {
    const s = Math.sign(lat), over = Math.abs(lat) - LIM;
    k.x -= rxs[idx] * s * over;
    k.z -= rzs[idx] * s * over;
    const vl = k.vx * rxs[idx] + k.vz * rzs[idx];
    if (vl * s > 0) { k.vx -= rxs[idx] * vl * 1.3; k.vz -= rzs[idx] * vl * 1.3; }
    k.vx *= 0.92; k.vz *= 0.92;
    if (k.isP && Math.abs(vl) > 15) sfxHit();
  }

  let d = idx - k.lastIdx;
  if (d > M / 2) d -= M; else if (d < -M / 2) d += M;
  k.prog += d;
  k.lastIdx = idx;
  k.idx = idx;
  k.lap = clamp(Math.floor(k.prog / M) + 1, 1, LAPS);

  if (!k.finished && k.prog >= LAPS * M) {
    k.finished = true;
    k.place = ++finishCount;
    k.finishT = raceT;
    if (k.isP) finishedNow = true;
  }
}

// Tabrakan antar kart
function collideKarts() {
  for (let p = 0; p < karts.length; p++) for (let q = p + 1; q < karts.length; q++) {
    const A = karts[p], B = karts[q];
    const dx = B.x - A.x, dz = B.z - A.z, d2 = dx * dx + dz * dz;
    if (d2 < 9 && d2 > 0.0001) {
      const d = Math.sqrt(d2), o = (3 - d) / 2, ux = dx / d, uz = dz / d;
      A.x -= ux * o; A.z -= uz * o;
      B.x += ux * o; B.z += uz * o;
    }
  }
}

// Kontrol AI: ikuti lintasan di depan, pelan di tikungan
function aiControl(k) {
  const t = (k.idx + 10 + k.aiLook) % M;
  const gx = px[t] + rxs[t] * k.aiOff, gz = pz[t] + rzs[t] * k.aiOff;
  const want = Math.atan2(gx - k.x, gz - k.z);
  const diff = wrap(want - k.yaw);
  const turn = Math.abs(wrap(yawT[t] - yawT[k.idx]));
  const spd = Math.hypot(k.vx, k.vz);
  const tv = k.vmax * (1 - Math.min(0.35, turn * 1.8));
  const thr = spd < tv - 1 ? 1 : (spd > tv + 4 ? -0.4 : 0.1);
  return { thr, steer: clamp(diff * 2.6, -1, 1) };
}

// ================= DRIFT & MINI-TURBO =================
function updateDrift(k, dt, steer, btn) {
  if (!k.isP) return;   // AI tidak drift
  const sp = Math.abs(k.f);
  if (!k.drifting) {
    if (btn && Math.abs(steer) > 0.3 && sp > 22) {
      k.drifting = true; k.driftDir = Math.sign(steer); k.charge = 0; k.tier = 0;
    }
  } else {
    if (!btn || sp < 8) { releaseDrift(k); return; }
    k.charge += dt;
    const nt = k.charge >= 2 ? 2 : (k.charge >= 1 ? 1 : 0);
    if (nt !== k.tier) { k.tier = nt; if (nt > 0) sfxMini(nt); }
  }
}
function releaseDrift(k) {
  if (k.tier > 0) {
    k.boostT = k.tier === 2 ? 1.6 : 1.0;
    k.boostMul = k.tier === 2 ? 1.28 : 1.15;
    sfxBoost();
    showMsg(k.tier === 2 ? 'SUPER MINI TURBO!' : 'MINI TURBO!');
  }
  k.drifting = false; k.charge = 0; k.tier = 0;
}

// ================= ITEM =================
function giveItem(k) {
  const r = Math.random();
  k.item = r < 0.4 ? 'turbo' : (r < 0.7 ? 'banana' : 'missile');
  k.itemDelay = k.isP ? 0 : 1 + Math.random() * 2;
  if (k.isP) { sfxPickup(); showMsg('ITEM: ' + ITEM_NAME[k.item]); }
}
function pickTarget(owner) {
  let best = null, bd = Infinity;
  for (const o of karts) {
    if (o === owner || o.finished) continue;
    const d = o.prog - owner.prog;
    if (d > 0 && d < bd) { bd = d; best = o; }
  }
  return best;
}
function useItem(k) {
  if (!k || !k.item) return;
  const it = k.item;
  k.item = null;
  const sx = Math.sin(k.yaw), sz = Math.cos(k.yaw);
  if (it === 'turbo') {
    k.boostT = 1.4; k.boostMul = 1.35;
    if (k.isP) sfxBoost();
  } else if (it === 'banana') {
    const mesh = new THREE.Mesh(bananaG, bananaM);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(k.x - sx * 3.5, 0.4, k.z - sz * 3.5);
    scene.add(mesh);
    bananas.push({ x: k.x - sx * 3.5, z: k.z - sz * 3.5, owner: k, t: 0, mesh });
    sfxDrop();
  } else if (it === 'missile') {
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(missBody, missM); body.rotation.x = Math.PI / 2; mesh.add(body);
    const tip = new THREE.Mesh(missTip, missTipM); tip.rotation.x = Math.PI / 2; tip.position.z = 1.6; mesh.add(tip);
    scene.add(mesh);
    missiles.push({ x: k.x + sx * 3, z: k.z + sz * 3, yaw: k.yaw, owner: k, target: pickTarget(k), t: 0, mesh });
    sfxMissile();
  }
}
function hitKart(k, type) {
  k.stunT = 1.2; k.drifting = false; k.charge = 0; k.tier = 0; k.boostT = 0; k.boostMul = 1;
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2, s = 6 + Math.random() * 6;
    spawnPart(k.x, 1.5, k.z, PM.boom, Math.cos(a) * s, 4 + Math.random() * 4, Math.sin(a) * s, 0.6, 0.6);
  }
  sfxHit();
  if (k.isP) showMsg(type === 'missile' ? 'KENA ROKET!' : 'KENA PISANG!');
}

// ================= MESSAGE, CAMERA, RACE FLOW =================
const msgEl = $('msg');
let msgT = 0;
function showMsg(text) { msgEl.textContent = text; msgEl.style.opacity = 1; msgT = 1.3; }

function showOverlay(title, text, btn, foot) {
  $('ovTitle').textContent = title;
  $('ovText').textContent = text;
  $('ovBtn').textContent = btn;
  $('ovFoot').textContent = foot || '';
  $('overlay').classList.add('show');
}
function hideOverlay() { $('overlay').classList.remove('show'); }

function clearWorld() {
  for (const k of karts) scene.remove(k.group);
  for (const b of bananas) scene.remove(b.mesh);
  for (const m of missiles) scene.remove(m.mesh);
  bananas.length = 0; missiles.length = 0;
  for (const b of boxes) { b.active = true; b.t = 0; b.mesh.visible = true; }
}

function startRace() {
  initAudio();
  clearWorld();
  karts = [];
  for (let i = 0; i < NKART; i++) karts.push(makeKart(i));
  player = karts[0];
  finishCount = 0; raceT = 0; cdT = 3; lastCd = -1; goT = 0; finishedNow = false;
  state = 'countdown';
  hideOverlay();
  $('cd').classList.remove('show');
  msgEl.style.opacity = 0;
  camera.position.set(player.x, 6, player.z - 12);
}

function togglePause() {
  if (state === 'race' || state === 'countdown') {
    state = 'paused';
    showOverlay('Jeda', 'Permainan dijeda.', 'Lanjutkan', 'Tekan P atau Esc untuk lanjut');
  } else if (state === 'paused') {
    state = raceT > 0 ? 'race' : 'countdown';
    hideOverlay();
  }
}

function finishRace() {
  state = 'finished';
  sfxFinish();
  let foot;
  best = null;
  try { best = parseFloat(localStorage.getItem('tk-best-' + MAP + '-' + LAPS)) || null; } catch (e) {}
  if (best === null || raceT < best) {
    best = raceT;
    try { localStorage.setItem('tk-best-' + MAP + '-' + LAPS, String(best)); } catch (e) {}
    foot = 'Rekor baru!';
  } else {
    foot = 'Rekor terbaik: ' + fmt(best);
  }
  const place = player.place;
  showOverlay(place === 1 ? 'Juara!' : 'Finish di posisi ' + place, 'Waktu kamu: ' + fmt(raceT), 'Balapan Lagi', foot);
}

$('ovBtn').addEventListener('click', () => { if (state === 'paused') togglePause(); else startRace(); });
$('ovSound').addEventListener('click', () => setMute(!muted));
$('soundBtn').addEventListener('click', () => setMute(!muted));
$('pauseBtn').addEventListener('click', togglePause);

// ================= UPDATE (logika, 60x per detik) =================
function update(dt) {
  if (state === 'countdown') {
    cdT -= dt;
    const n = Math.ceil(cdT);
    if (n !== lastCd && n > 0) {
      lastCd = n;
      $('cd').textContent = n;
      $('cd').classList.add('show');
      sfxCount(n, false);
    }
    if (cdT <= 0) {
      state = 'race';
      goT = 0.9;
      $('cd').textContent = 'GO!';
      $('cd').classList.add('show');
      sfxCount(0, true);
    }
    return;
  }
  if (state !== 'race') return;

  raceT += dt;
  goT -= dt;
  if (goT <= 0) $('cd').classList.remove('show');
  readInput();

  for (const k of karts) {
    if (k.boostT > 0) { k.boostT -= dt; if (k.boostT <= 0) k.boostMul = 1; }
    if (k.stunT > 0) { k.stunT -= dt; k.visSpin += 14 * dt; } else { k.visSpin *= Math.max(0, 1 - 6 * dt); }

    let thr = 0, st = 0;
    if (k.finished) {
      thr = 0; st = 0;
    } else if (k.isP) {
      k.steerIn += (inp.steer - k.steerIn) * Math.min(1, 10 * dt);
      updateDrift(k, dt, k.steerIn, inp.drift);
      thr = inp.thr; st = k.steerIn;
    } else {
      const ai = aiControl(k);
      thr = ai.thr; st = ai.steer;
      if (k.item) {
        k.itemDelay -= dt;
        if (k.itemDelay <= 0 && k.stunT <= 0) useItem(k);
      }
    }
    if (k.stunT > 0 && k.drifting) releaseDrift(k);

    drive(k, thr, st, dt);
    trackKart(k);

    // Asap drift dari roda belakang
    if (k.isP && k.drifting && Math.abs(k.f) > 12) {
      k.smokeT -= dt;
      if (k.smokeT <= 0) {
        k.smokeT = 0.035;
        const sx = Math.sin(k.yaw), sz = Math.cos(k.yaw);
        const mat = k.tier === 2 ? PM.orange : (k.tier === 1 ? PM.blue : PM.smoke);
        for (const side of [-1, 1]) {
          const ox = sz * side * 1.0, oz = -sx * side * 1.0;
          spawnPart(k.x - sx * 1.4 + ox, 0.5, k.z - sz * 1.4 + oz, mat, ox * 0.2, 1.2, oz * 0.2, 0.45, 0.5);
        }
      }
    }
  }
  collideKarts();

  // Item box
  for (const b of boxes) {
    if (!b.active) {
      b.t -= dt;
      if (b.t <= 0) { b.active = true; b.mesh.visible = true; }
      continue;
    }
    for (const k of karts) {
      if (!k.item && !k.finished && Math.hypot(k.x - b.x, k.z - b.z) < 3) {
        giveItem(k);
        b.active = false; b.t = 3; b.mesh.visible = false;
        break;
      }
    }
  }

  // Pisang
  for (let i = bananas.length - 1; i >= 0; i--) {
    const b = bananas[i];
    b.t += dt;
    let hit = null;
    for (const k of karts) {
      if (b.owner === k && b.t < 1.2) continue;
      if (Math.hypot(k.x - b.x, k.z - b.z) < 2.6) { hit = k; break; }
    }
    if (hit) hitKart(hit, 'banana');
    if (hit || b.t > 60) { scene.remove(b.mesh); bananas.splice(i, 1); }
  }

  // Roket (mengejar kart di depan)
  for (let i = missiles.length - 1; i >= 0; i--) {
    const m = missiles[i];
    m.t += dt;
    if (m.target && !m.target.finished) {
      const d = wrap(Math.atan2(m.target.x - m.x, m.target.z - m.z) - m.yaw);
      m.yaw += clamp(d, -3 * dt, 3 * dt);
    }
    m.x += Math.sin(m.yaw) * MISS_V * dt;
    m.z += Math.cos(m.yaw) * MISS_V * dt;
    m.mesh.position.set(m.x, 1.0, m.z);
    m.mesh.rotation.y = m.yaw;
    let hit = null;
    for (const k of karts) {
      if (k === m.owner) continue;
      if (Math.hypot(k.x - m.x, k.z - m.z) < 2.8) { hit = k; break; }
    }
    if (hit) hitKart(hit, 'missile');
    if (hit || m.t > 4) { scene.remove(m.mesh); missiles.splice(i, 1); }
  }

  if (finishedNow) finishRace();
}

// ================= RENDER (berjalan tiap frame) =================
const camTarget = new THREE.Vector3(), lookPt = new THREE.Vector3();
function syncVisuals(now) {
  const t = now / 1000;
  for (const k of karts) {
    k.group.position.set(k.x, 0, k.z);
    const slip = k.drifting ? k.driftDir * 0.25 : 0;
    k.group.rotation.y = k.yaw + k.visSpin + slip;
    k.group.rotation.z = clamp(k.steerIn, -1, 1) * 0.07 * clamp(Math.abs(k.f) / 50, 0, 1);
    k.flame.visible = k.boostT > 0;
    if (k.flame.visible) k.flame.scale.set(1, 0.8 + Math.random() * 0.4, 1);
  }
  for (const b of boxes) {
    if (!b.active) continue;
    b.mesh.rotation.y = t * 2;
    b.mesh.position.set(b.x, 2.2 + Math.sin(t * 3 + b.x) * 0.3, b.z);
  }
  for (const b of bananas) b.mesh.rotation.z = t * 2;
}

function updateCamera(dt) {
  if (!player) return;
  const sx = Math.sin(player.yaw), sz = Math.cos(player.yaw);
  const dist = 11 + Math.min(3, Math.hypot(player.vx, player.vz) * 0.03);
  camTarget.set(player.x - sx * dist, 5.5, player.z - sz * dist);
  const k = 1 - Math.exp(-6 * dt);
  camera.position.lerp(camTarget, k);
  lookPt.set(player.x + sx * 6, 1.2, player.z + sz * 6);
  camera.lookAt(lookPt);
  const wantFov = player.boostT > 0 ? 72 : 62;
  camera.fov += (wantFov - camera.fov) * k;
  camera.updateProjectionMatrix();
}

function updateAudio() {
  if (!AC || !player) return;
  const t = AC.currentTime;
  const racing = state === 'race' || state === 'countdown';
  const sp = Math.min(1.3, Math.abs(player.f) / PLAYER_V);
  const gear = Math.min(3, Math.floor(sp * 4));
  const rpm = Math.min(1.2, sp * 4 - gear);        // naik lalu turun tiap ganti gigi
  const base = 48 + gear * 9 + rpm * 55;
  engineOsc.frequency.setTargetAtTime(base, t, 0.06);
  engineOsc2.frequency.setTargetAtTime(base * 1.51, t, 0.06);
  engineSub.frequency.setTargetAtTime(base * 0.5, t, 0.06);
  engineLp.frequency.setTargetAtTime(260 + rpm * 500 + gear * 90, t, 0.08);
  engineGain.gain.setTargetAtTime(racing ? 0.07 : 0, t, 0.1);
  skidGain.gain.setTargetAtTime(racing && player.drifting ? 0.05 : 0, t, 0.05);
}

// ================= HUD =================
const hud = {
  lap: $('lap'), pos: $('pos'), time: $('time'), spd: $('spd'), item: $('item'), bar: $('barFill'), fps: $('fps')
};
function updateHud() {
  if (!player) return;
  hud.lap.textContent = player.lap + '/' + LAPS;
  const key = k => k.finished ? 1e6 - k.place : k.prog;
  const order = karts.slice().sort((a, b) => key(b) - key(a));
  hud.pos.textContent = (order.indexOf(player) + 1) + '/' + karts.length;
  hud.time.textContent = fmt(raceT);
  hud.spd.textContent = Math.round(Math.abs(player.f) * 3.2);
  hud.item.textContent = player.item ? ITEM_NAME[player.item] : '-';
  if (player.drifting) {
    const p = clamp(player.charge / 2, 0, 1);
    hud.bar.style.width = (p * 100) + '%';
    hud.bar.style.background = player.tier === 2 ? '#ff9f1c' : (player.tier === 1 ? '#4fc3ff' : '#dfe6ee');
  } else if (player.boostT > 0) {
    hud.bar.style.width = clamp(player.boostT / 1.6, 0, 1) * 100 + '%';
    hud.bar.style.background = '#ffd166';
  } else {
    hud.bar.style.width = '0%';
  }
}

// ================= LOOP =================
let last = performance.now(), acc = 0, hudT = 0, fpsN = 0, fpsT = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (state === 'countdown' || state === 'race') {
    acc += dt;
    while (acc >= STEP) { update(STEP); acc -= STEP; }
  } else {
    acc = 0;
  }
  if (finishedNow && state === 'race') finishRace();

  if (modelMixer) modelMixer.update(dt);
  syncVisuals(now);
  drawMinimap();
  followSun();
  updateParts(dt);
  if (state === 'menu') lobbyCamera(now); else updateCamera(dt);
  updateAudio();
  renderer.render(scene, camera);

  if (msgT > 0) { msgT -= dt; if (msgT <= 0) msgEl.style.opacity = 0; }

  hudT += dt;
  if (hudT >= 0.2) { hudT = 0; updateHud(); }

  fpsN++; fpsT += dt;
  if (fpsT >= 0.5) { hud.fps.textContent = Math.round(fpsN / fpsT) + ' FPS'; fpsN = 0; fpsT = 0; }

  requestAnimationFrame(loop);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (state === 'race' || state === 'countdown')) togglePause();
});

// ================= MULAI =================
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sun.castShadow = true;
const mobile = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;
sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 300 });
scene.add(sun.target);
function followSun() {
  if (!player) return;
  sun.position.set(player.x + 40, 70, player.z + 25);
  sun.target.position.set(player.x, 0, player.z);
}
loadMap(0);
initLobby();
requestAnimationFrame(loop);
