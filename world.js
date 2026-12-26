// ===== MAP: tiga lintasan original =====
const M = 600, HW = 8, KERB = 1.6;
const MAPS = [
  { name: 'Lembah Hijau', sky: 0x8fd3f7, ground: '#5aa944', leaf: 0x2f7d3a, hill: 0x4f8f4a, rx: 260, ry: 165, a: [0.16, 3], b: [0.08, 5] },
  { name: 'Gurun Senja', sky: 0xffb27a, ground: '#d9a55b', leaf: 0x6f8f3a, hill: 0xb8703f, rx: 300, ry: 150, a: [0.22, 2], b: [0.07, 6] },
  { name: 'Puncak Salju', sky: 0xbfd6ee, ground: '#e8f1f8', leaf: 0x2c5f55, hill: 0xdfeaf5, rx: 230, ry: 200, a: [0.12, 4], b: [0.06, 7] }
];
const px = new Float32Array(M), pz = new Float32Array(M), tx = new Float32Array(M), tz = new Float32Array(M);
const rxs = new Float32Array(M), rzs = new Float32Array(M), yawT = new Float32Array(M);
let world = null;

function makeTex(base, n, repeat) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d'); c.fillStyle = base; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < n; i++) {
    c.fillStyle = i % 2 ? '#ffffff22' : '#00000022';
    c.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function strip(a, b, y, color, map) {
  const pos = [], col = [], uv = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= M; i++) {
    const k = i % M;
    pos.push(px[k] + rxs[k] * a, y, pz[k] + rzs[k] * a, px[k] + rxs[k] * b, y, pz[k] + rzs[k] * b);
    c.setHex(color(k)); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    uv.push(0, i / 5, 1, i / 5);
    if (i < M) { const v = i * 2; idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: !map, map: map || null, side: THREE.DoubleSide }));
  m.receiveShadow = true; world.add(m);
}
function add(geo, color, x, y, z, ry = 0) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true }));
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; world.add(m); return m;
}
function loadMap(id) {
  const d = MAPS[id]; MAP = id;
  if (world) {
    scene.remove(world);
    world.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  }
  world = new THREE.Group(); scene.add(world);
  scene.background = new THREE.Color(d.sky); scene.fog = new THREE.Fog(d.sky, 180, 700);
  const ctrl = [];
  for (let i = 0; i < 28; i++) {
    const t = i / 28 * Math.PI * 2, r = 1 + d.a[0] * Math.sin(d.a[1] * t) + d.b[0] * Math.cos(d.b[1] * t);
    ctrl.push(new THREE.Vector3(Math.cos(t) * d.rx * r, 0, Math.sin(t) * d.ry * r));
  }
  const sp = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal').getSpacedPoints(M);
  for (let i = 0; i < M; i++) { px[i] = sp[i].x; pz[i] = sp[i].z; }
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M, h = (i - 1 + M) % M, dx = px[j] - px[h], dz = pz[j] - pz[h], L = Math.hypot(dx, dz);
    tx[i] = dx / L; tz[i] = dz / L; rxs[i] = tz[i]; rzs[i] = -tx[i]; yawT[i] = Math.atan2(tx[i], tz[i]);
  }
  const white = () => 0xffffff, kerb = k => Math.floor(k / 5) % 2 ? 0xe63946 : 0xffffff;
  strip(-HW, HW, 0, white, makeTex('#5d616b', 5000, 1));
  strip(-0.25, 0.25, 0.02, k => Math.floor(k / 10) % 2 ? 0x5d616b : 0xf4f4f4);
  for (const s of [-1, 1]) strip(s * (HW - 0.7) - 0.15, s * (HW - 0.7) + 0.15, 0.025, white);
  strip(HW, HW + KERB, 0.03, kerb); strip(-HW - KERB, -HW, 0.03, kerb);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshLambertMaterial({ map: makeTex(d.ground, 4500, 160) }));
  gr.rotation.x = -Math.PI / 2; gr.position.y = -0.05; gr.receiveShadow = true; world.add(gr);

  // Gerbang start
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.6, 0.6, 9, 10), 0x2b3445, px[0] + rxs[0] * s * (HW + 2), 4.5, pz[0] + rzs[0] * s * (HW + 2));
  add(new THREE.BoxGeometry(2 * HW + 5, 2, 0.8), 0xffd166, px[0], 9, pz[0], yawT[0]);
  for (let i = 0; i < 16; i++) add(new THREE.BoxGeometry(1, 0.1, 1), i % 2 ? 0x111111 : 0xffffff, px[0] + rxs[0] * (i - 7.5), 0.06, pz[0] + rzs[0] * (i - 7.5), yawT[0]);

  // Pohon, batu, gunung
  const clear = (x, z, r) => { for (let i = 0; i < M; i += 3) if (Math.hypot(px[i] - x, pz[i] - z) < r) return false; return true; };
  const trunkG = new THREE.CylinderGeometry(0.35, 0.5, 2.4, 7), leafG = new THREE.ConeGeometry(2.4, 5, 8), rockG = new THREE.DodecahedronGeometry(1.4);
  for (let n = 0; n < 130; n++) {
    const k = Math.floor(Math.random() * M), s = (Math.random() < 0.5 ? -1 : 1) * (HW + 7 + Math.random() * 35);
    const x = px[k] + rxs[k] * s, z = pz[k] + rzs[k] * s;
    if (!clear(x, z, HW + 5)) continue;
    if (n % 6 === 0) add(rockG, 0x8d8d96, x, 0.7, z, n);
    else { add(trunkG, 0x7a4e2d, x, 1.2, z); add(leafG, d.leaf, x, 4.6, z); if (id === 2) add(new THREE.ConeGeometry(1.2, 2, 8), 0xffffff, x, 6.2, z); }
  }
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2, h = 50 + Math.random() * 60;
    add(new THREE.ConeGeometry(70, h, 7), d.hill, Math.cos(a) * 520, h / 2 - 2, Math.sin(a) * 460).castShadow = false;
  }
  boxes.forEach((b, j) => {
    const k = Math.floor(M * (j + 0.5) / 8), lat = ((j % 3) - 1) * 4;
    b.x = px[k] + rxs[k] * lat; b.z = pz[k] + rzs[k] * lat;
  });
}

// ===== Minimap =====
const mini = document.getElementById('mini').getContext('2d');
function drawMinimap() {
  if (state === 'menu') return;
  let max = 1;
  for (let i = 0; i < M; i += 10) max = Math.max(max, Math.abs(px[i]), Math.abs(pz[i]));
  const s = 115 / max, X = x => 130 - x * s, Y = z => 130 - z * s;
  mini.clearRect(0, 0, 260, 260);
  mini.strokeStyle = '#fff'; mini.lineWidth = 7; mini.beginPath();
  for (let i = 0; i <= M; i += 6) mini.lineTo(X(px[i % M]), Y(pz[i % M]));
  mini.stroke();
  for (let i = karts.length - 1; i >= 0; i--) {
    mini.fillStyle = '#' + KCOL[i].toString(16).padStart(6, '0');
    mini.beginPath(); mini.arc(X(karts[i].x), Y(karts[i].z), i ? 7 : 10, 0, 7); mini.fill();
  }
}
