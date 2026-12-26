// ===== Model kart 3D: bodi membulat, pembalap, roda berpelek =====
const stdMat = (color, rough = 0.4, metal = 0.15) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.45 });
function makeKartMeshV2(color) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const paint = stdMat(color, 0.25, 0.3), dark = stdMat(0x1f2430), chrome = stdMat(0xd5dae2, 0.2, 0.8);
  const skin = stdMat(0xffd0a0, 0.7, 0), white = stdMat(0xffffff);
  const part = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m;
  };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 16);
  part(cap(0.6, 2.0), paint, 0, 0.7, 0, Math.PI / 2).scale.set(1.35, 1, 0.65);          // bodi
  part(new THREE.SphereGeometry(0.6, 20, 14), paint, 0, 0.68, 1.6).scale.set(1.1, 0.6, 1.2); // hidung
  for (const s of [-1, 1]) {
    part(cap(0.28, 1.3), paint, s * 0.85, 0.6, -0.1, Math.PI / 2);
    part(cap(0.1, 0.55), paint, s * 0.4, 1.3, 0.05, Math.PI / 2.4);                    // lengan
    part(new THREE.SphereGeometry(0.12, 8, 8), white, s * 0.3, 1.2, 0.45);             // sarung tangan
    part(new THREE.SphereGeometry(0.07, 8, 8), dark, s * 0.15, 1.95, 0.12);            // mata
    part(new THREE.SphereGeometry(0.14, 10, 8), stdMat(0xfff2a8, 0.1, 0), s * 0.4, 0.75, 2.2);
    part(new THREE.CylinderGeometry(0.13, 0.17, 0.7, 12), chrome, s * 0.4, 0.75, -1.85, Math.PI / 2.2);
    part(new THREE.BoxGeometry(0.1, 0.7, 0.3), dark, s * 0.8, 1.2, -1.6);
    for (const [z, r] of [[1.25, 0.46], [-1.15, 0.6]]) {
      const x = s * 1.25;
      part(new THREE.TorusGeometry(r - 0.18, 0.2, 12, 24), stdMat(0x15151a, 0.9, 0), x, r, z, 0, Math.PI / 2);
      part(new THREE.CylinderGeometry(r - 0.24, r - 0.24, 0.3, 16), chrome, x, r, z, 0, 0, Math.PI / 2);
      for (let k = 0; k < 3; k++) part(new THREE.BoxGeometry(0.34, (r - 0.24) * 1.8, 0.07), dark, x, r, z, k * Math.PI / 3);
      part(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), dark, s * 1.0, r, z, 0, 0, Math.PI / 2);
    }
  }
  part(cap(0.33, 0.35), dark, 0, 1.3, -0.35);                                        // badan
  part(new THREE.SphereGeometry(0.4, 20, 16), skin, 0, 1.9, -0.25);                    // kepala
  part(new THREE.SphereGeometry(0.47, 20, 12, 0, Math.PI * 2, 0, Math.PI / 1.9), paint, 0, 1.98, -0.3, -0.25); // helm
  part(new THREE.TorusGeometry(0.27, 0.06, 8, 20), dark, 0, 1.2, 0.55, -0.4);          // setir
  part(cap(0.14, 1.9), paint, 0, 1.6, -1.7, 0, 0, Math.PI / 2).scale.set(0.6, 1, 2);   // spoiler
  part(cap(0.14, 1.7), dark, 0, 0.4, 2.15, 0, 0, Math.PI / 2);                        // bumper
  const flame = part(kFlame, flameM, 0, 0.75, -2.7, -Math.PI / 2);
  flame.castShadow = false; flame.visible = false;
  return { group: g, flame };
}

// ===== Model .glb milik sendiri (dipakai untuk kart pemain) =====
let customModel = null, modelMixer = null;
// Skala ke panjang 4.4, taruh di tengah, dan dudukkan di tanah
function useModel(obj, clips = []) {
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
  const len = Math.max(size.x, size.z);
  if (!(len > 0)) throw new Error('Model kosong');
  const center = box.getCenter(new THREE.Vector3());
  obj.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  customModel = new THREE.Group(); customModel.add(obj); customModel.scale.setScalar(4.4 / len);
  modelMixer = null;
  if (clips.length) { modelMixer = new THREE.AnimationMixer(obj); modelMixer.clipAction(clips[0]).play(); }
}
function makeVehicle(i) {
  const v = makeKartMeshV2(KCOL[i]);
  if (i === 0 && customModel) {
    v.group.children.forEach(c => { if (c !== v.flame) c.visible = false; });
    v.group.add(customModel);
  }
  return v;
}
