// ===== Lobby awal =====
const sel = { map: 0, color: 0, diff: 1, laps: 3, mode: 'race' };
const COLORS = [['Merah', 0xe63946], ['Biru', 0x2a9df4], ['Kuning', 0xffb703], ['Hijau', 0x8ac926], ['Ungu', 0x8e5cff], ['Pink', 0xff5fb0]];

function el(tag, cls, text, parent) {
  const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.appendChild(e); return e;
}
function previewKarts() {
  clearWorld(); karts = [];
  for (let i = 0; i < NKART; i++) karts.push(makeKart(i));
  player = karts[0];
}
function renderLobby() {
  const p = $('panel'); p.textContent = '';
  const row = (label, key, items) => {
    const r = el('div', 'row', '', p); el('span', 'lbl', label, r);
    for (const [name, val] of items) {
      const b = el('button', 'opt' + (sel[key] === val ? ' sel' : ''), name, r);
      b.onclick = () => { sel[key] = val; applyLobby(key); };
    }
  };
  row('MAP', 'map', MAPS.map((m, i) => [m.name, i]));
  row('WARNA', 'color', COLORS.map((c, i) => [c[0], i]));
  row('MODE', 'mode', [['Balapan', 'race'], ['Time Trial', 'tt']]);
  row('LEVEL', 'diff', [['Santai', 0.9], ['Normal', 1], ['Sulit', 1.1]]);
  row('PUTARAN', 'laps', [['1', 1], ['3', 3], ['5', 5]]);
  el('button', 'btn', 'MAIN', p).onclick = () => { $('lobby').style.display = 'none'; document.body.classList.remove('menu'); startRace(); };
  const r = el('div', 'row', '', p);
  const info = el('div', '', '', p); info.id = 'info';
  el('button', 'opt', muted ? 'Suara: OFF' : 'Suara: ON', r).onclick = () => { initAudio(); setMute(!muted); renderLobby(); };
  el('button', 'opt', 'Musik +/-', r).onclick = () => {
    initAudio(); const v = musicBus.gain.value > 0.5 ? 0 : musicBus.gain.value + 0.2;
    musicBus.gain.value = v; info.textContent = 'Volume musik: ' + Math.round(v * 100) + '%';
  };
  el('button', 'opt', 'Cara Main', r).onclick = () => { info.textContent = 'Panah/WASD: jalan. Space: drift. E: item. P: jeda. Di HP pakai tombol layar, posisi landscape.'; };
  el('button', 'opt', 'Rekor', r).onclick = () => {
    let v = null; try { v = localStorage.getItem('tk-best-' + sel.map + '-' + sel.laps); } catch (e) {}
    info.textContent = 'Rekor ' + MAPS[sel.map].name + ': ' + (v ? fmt(+v) : 'belum ada');
  };
  el('button', 'opt', 'Muat Model .glb', r).onclick = () => pickModel(info);
  if (customModel) {
    el('button', 'opt', 'Putar Model', r).onclick = () => { customModel.rotation.y += Math.PI / 2; };
    el('button', 'opt', 'Model Bawaan', r).onclick = () => { customModel = null; modelMixer = null; previewKarts(); renderLobby(); };
  }
  el('button', 'opt', 'Layar Penuh', r).onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
  };
}
function pickModel(info) {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.glb';
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    info.textContent = 'Memuat ' + file.name + '...';
    try {
      const gltf = await new GLTFLoader().parseAsync(await file.arrayBuffer(), '');
      useModel(gltf.scene, gltf.animations);
      previewKarts(); renderLobby();
    } catch (e) {
      info.textContent = 'Model gagal dimuat. Pakai .glb tanpa kompresi Draco, Meshopt, atau KTX2.';
    }
  };
  input.click();
}
function applyLobby(key) {
  DIFF = sel.diff; LAPS = sel.laps; NKART = sel.mode === 'tt' ? 1 : 4;
  // warna pemain ditukar dengan CPU yang memakai warna sama
  const base = [0, 1, 2, 3].map(i => COLORS[i][1]).filter(c => c !== COLORS[sel.color][1]);
  KCOL.splice(0, 4, COLORS[sel.color][1], ...base.slice(0, 3));
  if (key === 'map') loadMap(sel.map);
  previewKarts(); renderLobby();
}
function lobbyCamera(now) {
  const a = now / 3500;
  camera.position.set(player.x + Math.sin(a) * 9, 4.2, player.z + Math.cos(a) * 9);
  camera.lookAt(player.x, 0.2, player.z);
  if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); }
}
function showLobby() {
  state = 'menu'; hideOverlay(); $('cd').classList.remove('show'); msgEl.style.opacity = 0;
  $('lobby').style.display = 'flex'; document.body.classList.add('menu');
  previewKarts(); renderLobby();
}
function initLobby() {
  $('ovLobby').onclick = showLobby;
  showLobby();
}
