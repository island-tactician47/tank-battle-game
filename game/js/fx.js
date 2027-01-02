// 戦車戦 - 爆発・煙・砂ぼこり・曳光と効果音（どちらも外部ファイルなし）
window.TK = window.TK || {};

TK.fx = (function () {
  let scene = null, puffTex = null, smokeTex = null, flash = null, flashT = 0, scarMat = null;
  const scars = [];                                       // 地面の焦げ跡（古い物から消す）
  const parts = [], tracers = new Map(), beams = [];      // beams: レーザーの光線（短い間だけ光る）
  let tracerGeo, tracerMat, emgMat, mslGeo, mslMat, flameMat;

  function init(sc) {
    scene = sc;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    puffTex = new THREE.CanvasTexture(c);
    smokeTex = TK.fieldTex.smoke();
    // 発砲・爆発で周りを一瞬照らす光（いつも置いておき、明るさだけ変える。足し引きすると画面の描き直しが重くなる）
    flash = new THREE.PointLight(0xffb060, 0, 38, 2); scene.add(flash);
    scarMat = new THREE.MeshBasicMaterial({ map: TK.fieldTex.scorch(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    tracerGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.2, 5).rotateX(Math.PI / 2);
    tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false });
    emgMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, fog: false });
    mslGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8).rotateX(Math.PI / 2);
    mslMat = new THREE.MeshBasicMaterial({ color: 0x4a4f42 });
    flameMat = new THREE.SpriteMaterial({ map: puffTex, color: 0xffb050, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  }
  // 撃破の演出を大きくする倍率。BIG と中心 AT があると、その間に出す火や煙は中心から広がって大きくなる
  let BIG = 1, AT = null;
  function scaled(at, k, f) { BIG = k; AT = at; try { f(); } finally { BIG = 1; AT = null; } }
  function puff(pos, color, size, life, vel, opt) {
    if (parts.length > (fancy ? 800 : 420)) return;
    const m = new THREE.SpriteMaterial({ map: opt && opt.add || size < 0.6 ? puffTex : smokeTex, color, rotation: Math.random() * 6.28, transparent: true, depthWrite: false, opacity: opt && opt.opacity || 0.9, blending: opt && opt.add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const s = new THREE.Sprite(m);
    if (AT) { pos = pos.clone().sub(AT).multiplyScalar(BIG).add(AT); size *= BIG; if (vel) vel = vel.clone().multiplyScalar(Math.sqrt(BIG)); }
    s.position.copy(pos); s.scale.setScalar(size);
    scene.add(s);
    parts.push({ s, age: 0, life, size, grow: opt && opt.grow !== undefined ? opt.grow : 1.6, v: vel || new THREE.Vector3(), o: m.opacity, g: opt && opt.gravity || 0 });
  }
  const R = k => (Math.random() - 0.5) * k;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  function light(pos, power) { if (power > flash.intensity) { flash.position.copy(pos); flash.intensity = power; flashT = 0; } }
  // 地面の焦げ跡: 地形に沿わせた小さな板
  function scar(pos, r) {
    const W = TK.world; if (!W || !scarMat) return;
    const g = new THREE.PlaneGeometry(r * 2, r * 2, 3, 3).rotateX(-Math.PI / 2).rotateY(Math.random() * 6.28), q = g.attributes.position;
    const lift = W.stage && (W.stage.town || W.stage.plan) ? 0.14 : 0.05;        // 舗装（高さ0.05〜0.12）がある戦場は、その上に出す
    for (let i = 0; i < q.count; i++) q.setY(i, W.height(pos.x + q.getX(i), pos.z + q.getZ(i)) + lift);
    const m = new THREE.Mesh(g, scarMat); m.position.set(pos.x, 0, pos.z); m.renderOrder = 1; scene.add(m); scars.push(m);
    if (scars.length > 40) { const o = scars.shift(); scene.remove(o); o.geometry.dispose(); }
  }
  function muzzle(pos, dir, big) {
    puff(pos.clone().addScaledVector(dir, 0.4), 0xffd070, 3.2 * big, 0.09, null, { add: true });
    puff(pos.clone().addScaledVector(dir, 1.2), 0xff8a30, 2.2 * big, 0.14, null, { add: true });
    puff(pos.clone().addScaledVector(dir, 2.4), 0xffe0a0, 1.4 * big, 0.07, null, { add: true });
    for (let i = 0; i < 7; i++) puff(pos.clone().addScaledVector(dir, i * 0.35), 0xb9b2a4, 1.2 * big, 1.1 + Math.random(), V(dir.x * (7 - i) + R(2), 0.5 + R(1), dir.z * (7 - i) + R(2)), { opacity: 0.55 });
    // 砲口の下の地面から舞い上がる砂ぼこり（爆風）
    const W = TK.world, g = pos.clone().addScaledVector(dir, 2.5);
    if (W) { g.y = W.height(g.x, g.z) + 0.6; for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28; puff(g, 0xa8987a, 1.3 * big, 1.2 + Math.random() * 0.6, V(Math.cos(a) * 6 + dir.x * 4, 0.6, Math.sin(a) * 6 + dir.z * 4), { opacity: 0.4, grow: 2.2 }); } }
    light(pos.clone().addScaledVector(dir, 1.5), 5 * big);
  }
  // 電磁砲の発射: 青白い閃光と、砲身のまわりに散る火花
  function emg(pos, dir) {
    puff(pos.clone().addScaledVector(dir, 0.4), 0xbfefff, 5, 0.12, null, { add: true });
    puff(pos.clone().addScaledVector(dir, 1.6), 0x3fa8ff, 3.4, 0.22, null, { add: true });
    for (let i = 0; i < 18; i++) puff(pos.clone().addScaledVector(dir, -i * 0.2), 0x8fdcff, 0.3, 0.18 + Math.random() * 0.2, V(R(14), R(10) + 2, R(14)), { add: true, grow: 0 });
  }
  // レーザーの光線: 砲口から当たった所まで、赤く光る細い柱を一瞬だけ出す
  let beamGeo = null;
  function beam(from, to, rail) {      // rail: 電磁砲の青白い光の筋
    if (!beamGeo) beamGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    const len = from.distanceTo(to);
    const nova = rail === 'nova';
    for (const [w, color, op] of nova ? [[0.7, 0xffffff, 1], [1.6, 0xffb060, 0.7], [3.0, 0xff5020, 0.35]] : rail ? [[0.11, 0xf0fbff, 1], [0.42, 0x3fa8ff, 0.6]] : [[0.09, 0xfff0f0, 1], [0.32, 0xff3030, 0.55]]) {
      const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      m.position.copy(from); m.lookAt(to); m.scale.set(w, w, len); scene.add(m);
      beams.push({ m, age: 0, life: nova ? 0.6 : 0.16, op });
    }
    if (nova) {
      for (let d = 2; d < len; d += 5) puff(from.clone().lerp(to, d / len).add(V(R(2), R(2), R(2))), 0xff9040, 1.6, 0.35 + Math.random() * 0.4, null, { add: true, opacity: 0.6 });
      puff(from.clone(), 0xffe0c0, 9, 0.3, null, { add: true }); puff(to.clone(), 0xffa060, 11, 0.5, null, { add: true }); light(from, 7); light(to, 7); return;
    }
    if (rail) { for (let d = 3; d < len; d += 6) puff(from.clone().lerp(to, d / len), 0x66ccff, 0.8, 0.12 + Math.random() * 0.1, null, { add: true, opacity: 0.7 }); light(to, 3); return; }
    puff(from.clone(), 0xff6060, 1.6, 0.12, null, { add: true });
    puff(to.clone(), 0xffa080, 2.2, 0.18, null, { add: true });
    for (let i = 0; i < 6; i++) puff(to.clone(), 0xff7040, 0.25, 0.3 + Math.random() * 0.3, V(R(8), 2 + Math.random() * 5, R(8)), { add: true, grow: 0, gravity: 9 });      // 焼けて散る火花
    light(to, 3);
  }
  // プラズマ砲の発射: 紫の閃光（溜めの量は写しでは分からないので一定）
  function plasma(pos, dir) {
    puff(pos.clone().addScaledVector(dir, 0.5), 0xf0c0ff, 5, 0.14, null, { add: true });
    puff(pos.clone().addScaledVector(dir, 1.8), 0xb040ff, 3.6, 0.25, null, { add: true });
    for (let i = 0; i < 12; i++) puff(pos.clone(), 0xd080ff, 0.35, 0.25 + Math.random() * 0.2, V(R(12) + dir.x * 6, R(8) + 2, R(12) + dir.z * 6), { add: true, grow: 0 });
    light(pos, 6);
  }
  // プラズマ砲の臨界: 車体のまわりに紫の火花。k（0〜1）が進むほど激しい
  function meltdown(pos, k) {
    const at = () => pos.clone().add(V(R(3), R(1.5) + 2, R(4)));
    if (Math.random() < 0.3 + k * 0.7) puff(at(), 0xd080ff, 0.3 + k * 0.5, 0.2 + Math.random() * 0.2, V(R(8 + k * 16), R(6) + 3, R(8 + k * 16)), { add: true, grow: 0 });
    if (Math.random() < k * 0.35) puff(at(), 0xb040ff, 1 + k * 3, 0.18, null, { add: true });
    if (Math.random() < k * 0.2) puff(at(), 0x2b2723, 1.2, 1.1, V(R(1), 2.5, R(1)), { opacity: 0.6 });
  }
  // レーザーの熱: 砲身のあたりに赤い火花と煙。k（0〜1）が進むほど激しい。緊急冷却中は白い蒸気
  function overheat(pos, k, cooling) {
    const at = () => pos.clone().add(V(R(1.2), R(0.5), R(1.2)));
    if (cooling) { if (Math.random() < 0.25 + k * 0.5) puff(at(), 0xe8eef2, 0.7 + k, 0.9, V(R(1), 2 + Math.random() * 2, R(1)), { opacity: 0.5 }); return; }
    if (Math.random() < k) puff(at(), 0xff7030, 0.3 + k * 0.4, 0.15 + Math.random() * 0.2, V(R(4 + k * 8), R(3) + 1.5, R(4 + k * 8)), { add: true, grow: 0 });
    if (Math.random() < k * 0.3) puff(at(), 0xff3010, 0.8 + k * 1.6, 0.15, null, { add: true });
    if (Math.random() < k * 0.25) puff(at(), 0x4a3a34, 0.8, 1.2, V(R(0.6), 2, R(0.6)), { opacity: 0.5 });
  }
  // ノヴァキャノンの溜め: 砲口に集まる光。k（0〜1）が進むほど大きい
  function nova(pos, k) {
    puff(pos.clone(), k > 0.8 ? 0xfff0e0 : 0xff8040, 0.4 + k * 2.4, 0.08, null, { add: true });
    if (Math.random() < 0.3 + k * 0.7) { const o = V(R(5), R(5), R(5)); puff(pos.clone().add(o), 0xffb060, 0.25, 0.22, o.multiplyScalar(-4), { add: true, grow: 0 }); }
  }
  function impact(pos, kind) {
    if (kind === 'ground') {
      for (let i = 0; i < 10; i++) puff(pos, 0x8a7656, 1.2 + Math.random(), 0.9 + Math.random() * 0.6, V(R(7), 2 + Math.random() * 7, R(7)), { gravity: 9, opacity: 0.85 });
      for (let i = 0; i < 8; i++) puff(pos, 0x3e3226, 0.45, 0.7 + Math.random() * 0.5, V(R(10), 5 + Math.random() * 9, R(10)), { gravity: 22, grow: 0, opacity: 1 });   // 飛び散る土の塊
      puff(pos, 0x6e6250, 2.2, 2.4, V(R(1), 1.2, R(1)), { opacity: 0.5, grow: 2.2 });     // 残って流れる土煙
      puff(pos, 0xffa040, 3, 0.12, null, { add: true });
      scar(pos, 1.4 + Math.random() * 0.8); light(pos, 2.5);
    } else if (kind === 'dud') {                                   // 不発のミサイル: 砕けた破片と少しの煙だけ
      for (let i = 0; i < 5; i++) puff(pos, 0x8a8680, 0.6, 0.6, V(R(5), 1 + Math.random() * 3, R(5)), { opacity: 0.6 });
    } else {
      puff(pos, 0xfff0b0, kind === 'bounce' || kind === 'armor' ? 1.8 : 3.8, 0.12, null, { add: true });
      for (let i = 0; i < 14; i++) puff(pos, 0xffc060, 0.3, 0.3 + Math.random() * 0.3, V(R(22), R(16) + 4, R(22)), { add: true, grow: 0, gravity: 18 });
      if (kind === 'pen') for (let i = 0; i < 6; i++) puff(pos, 0x3b342c, 1.6, 1.2, V(R(3), 1 + Math.random() * 2, R(3)), { opacity: 0.8 });
    }
  }
  function explode(pos) {
    light(pos.clone().setY(pos.y + 3), 9 * BIG); scar(pos, 4.2 * BIG);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; puff(pos.clone().setY(pos.y + 0.5), 0x9a8a6c, 2.2, 1.4, V(Math.cos(a) * 14, 0.4, Math.sin(a) * 14), { opacity: 0.45, grow: 2 }); }   // 地を這う爆風の輪
    for (let i = 0; i < 6; i++) puff(pos.clone().add(V(0, 2, 0)), 0x1c1915, 3, 6 + Math.random() * 3, V(R(2), 4 + Math.random() * 2, R(2)), { opacity: 0.7, grow: 3 });           // 高く上る黒煙
    // 火の玉: 光る芯は少なめにして白く飛ばないようにし、まわりは濃い橙の炎で形を見せる
    for (let i = 0; i < 5; i++) puff(pos.clone().add(V(R(1.5), R(1) + 1.5, R(1.5))), 0xff9a30, 2.2 + Math.random() * 1.5, 0.25 + Math.random() * 0.2, V(R(5), 2 + R(4), R(5)), { add: true, opacity: 0.7 });
    for (let i = 0; i < 9; i++) puff(pos.clone().add(V(R(3), R(1.5) + 1.8, R(3))), i % 3 ? 0xe8661a : 0xc23a0c, 2.5 + Math.random() * 2.5, 0.45 + Math.random() * 0.35, V(R(7), 3 + R(5), R(7)), { opacity: 0.95, grow: 1.2 });
    for (let i = 0; i < 16; i++) puff(pos.clone().add(V(R(2), 1.5, R(2))), 0x26221e, 2.5 + Math.random() * 2, 2 + Math.random() * 2, V(R(5), 2 + Math.random() * 5, R(5)), { opacity: 0.75 });
    for (let i = 0; i < 20; i++) puff(pos.clone().add(V(0, 1.5, 0)), 0xffb040, 0.35, 0.8 + Math.random(), V(R(24), 6 + Math.random() * 14, R(24)), { add: true, grow: 0, gravity: 20 });
  }
  // ---- 撃破の演出（派手）: 衝撃波の輪・吹き飛ぶ破片・火花・火柱・遅れて起きる誘爆。設定で以前の演出に戻せる
  let fancy = true;
  try { fancy = localStorage.getItem('tk-boom') !== '0'; } catch (e) {}
  const rings = [], chunks = [], later = [];
  let chunkGeo = null, chunkMat = null, ringGeo = null;
  function setFancy(on) { fancy = !!on; try { localStorage.setItem('tk-boom', fancy ? '1' : '0'); } catch (e) {} }
  function destroy(pos, spec) {
    // 大きさに比例（普通の戦車の長さ7mで1倍。ラーテは5倍）。大きい車体に埋もれないように、中心も上げる
    const k = Math.max(0.8, Math.min(5, (spec && spec.L || 7) / 7));
    if (k > 1) pos = pos.clone().setY(pos.y + ((spec.H || 3) - 3) * 0.6);
    scaled(pos, k, () => boom(pos, k));
  }
  function boom(pos, k) {
    explode(pos);
    if (!fancy) return;
    const W = TK.world, ground = W ? W.height(pos.x, pos.z) : pos.y;
    light(pos.clone().setY(pos.y + 4), 22);
    // 衝撃波: 地面を走る光の輪
    ringGeo = ringGeo || new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    ring.position.set(pos.x, ground + 0.6, pos.z); scene.add(ring); rings.push({ m: ring, age: 0, big: k });
    // 閃光と、ひと回り大きい火の玉
    puff(pos.clone().add(V(0, 2, 0)), 0xfff2c8, 14, 0.14, null, { add: true, opacity: 0.95, grow: 1 });
    for (let i = 0; i < 12; i++) puff(pos.clone().add(V(R(3), 2 + R(2), R(3))), i % 3 ? 0xff7a18 : 0xffc040, 4 + Math.random() * 3, 0.5 + Math.random() * 0.5, V(R(12), 4 + R(6), R(12)), { add: i % 2 === 0, opacity: 0.85, grow: 1.4 });
    // 火柱
    for (let i = 0; i < 16; i++) puff(pos.clone().add(V(R(1), 1 + i * 0.25, R(1))), i % 2 ? 0xff8c1a : 0xe0480c, 2.6, 0.4 + Math.random() * 0.4, V(R(2), 9 + Math.random() * 12, R(2)), { add: true, opacity: 0.8, grow: 0.8 });
    // 火花と燃える粉
    for (let i = 0; i < 60; i++) puff(pos.clone().add(V(0, 1.5, 0)), i % 4 ? 0xffb040 : 0xffffd0, 0.3 + Math.random() * 0.3, 1 + Math.random() * 1.4, V(R(40), 8 + Math.random() * 22, R(40)), { add: true, grow: 0, gravity: 22 });
    // 吹き飛ぶ鉄の破片
    chunkGeo = chunkGeo || new THREE.BoxGeometry(1, 1, 1);
    chunkMat = chunkMat || new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.9, emissive: 0x401400 });
    for (let i = 0; i < 14 && chunks.length < 90; i++) {
      const m = new THREE.Mesh(chunkGeo, chunkMat);
      m.position.copy(pos).add(V(R(2), 1.6, R(2)).multiplyScalar(k)); m.scale.set(0.15 + Math.random() * 0.55, 0.1 + Math.random() * 0.25, 0.15 + Math.random() * 0.7).multiplyScalar(k); scene.add(m);
      chunks.push({ m, v: V(R(24), 7 + Math.random() * 13, R(24)).multiplyScalar(Math.sqrt(k)), w: V(R(14), R(14), R(14)), age: 0, life: 2.4 + Math.random(), trail: i % 3 === 0 });
    }
    // 弾薬の誘爆: 少し遅れて3回
    for (const t of [0.35, 0.75, 1.3]) later.push({ t, big: k, pos: pos.clone().add(V(R(3), 1 + Math.random() * 1.5, R(3)).multiplyScalar(k)) });
  }
  function fancyUpdate(dt) {
    const W = TK.world;
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.age += dt; const k = r.age / 0.55;
      if (k >= 1) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); continue; }
      r.m.scale.setScalar((2 + 11 * (1 - (1 - k) * (1 - k))) * r.big); r.m.material.opacity = 0.35 * (1 - k);
    }
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i]; c.age += dt;
      if (c.age >= c.life) { scene.remove(c.m); chunks.splice(i, 1); continue; }
      c.v.y -= 22 * dt; c.m.position.addScaledVector(c.v, dt);
      const floor = W ? W.height(c.m.position.x, c.m.position.z) + 0.15 : 0;
      if (c.m.position.y < floor) { c.m.position.y = floor; c.v.set(c.v.x * 0.4, Math.abs(c.v.y) * 0.3, c.v.z * 0.4); c.w.multiplyScalar(0.4); }
      c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt; c.m.rotation.z += c.w.z * dt;
      if (c.trail && c.age < 1.2 && Math.random() < dt * 30) puff(c.m.position.clone(), 0x3a332c, 0.7, 0.9, V(0, 0.8, 0), { opacity: 0.5, grow: 1.8 });
    }
    for (let i = later.length - 1; i >= 0; i--) {
      const l = later[i]; l.t -= dt;
      if (l.t > 0) continue;
      later.splice(i, 1);
      light(l.pos.clone(), 10 * l.big); BIG = l.big; AT = l.pos;
      for (let k = 0; k < 7; k++) puff(l.pos.clone().add(V(R(1.5), R(1), R(1.5))), k % 2 ? 0xff9a30 : 0xe04a0c, 2 + Math.random() * 2, 0.35 + Math.random() * 0.3, V(R(8), 2 + R(5), R(8)), { add: k % 2 === 1, opacity: 0.9 });
      for (let k = 0; k < 14; k++) puff(l.pos.clone(), 0xffc060, 0.3, 0.6 + Math.random() * 0.6, V(R(22), 4 + Math.random() * 12, R(22)), { add: true, grow: 0, gravity: 20 });
      BIG = 1; AT = null;
    }
  }
  // 直射の榴弾の炸裂。r は爆風の半径(m)
  function burst(pos, r) {
    if (r >= 6) { explode(pos); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; puff(pos.clone().add(V(Math.cos(a) * r * 0.5, 0.8, Math.sin(a) * r * 0.5)), 0x8a7a5c, 3.5, 1.8, V(Math.cos(a) * 9, 1.5, Math.sin(a) * 9), { opacity: 0.6, grow: 2 }); } return; }
    light(pos.clone().setY(pos.y + 2), r); scar(pos, r * 0.6);
    for (let i = 0; i < r * 2; i++) puff(pos.clone().add(V(R(r * 0.6), R(1) + 0.8, R(r * 0.6))), i % 3 ? 0xe8661a : 0xffb040, r * 0.5, 0.3 + Math.random() * 0.25, V(R(4), 2 + R(3), R(4)), { add: true, opacity: 0.8 });
    for (let i = 0; i < r * 3; i++) puff(pos.clone().add(V(R(r), 0.6, R(r))), i % 2 ? 0x8a7a5c : 0x2b2723, r * 0.45, 1.2 + Math.random(), V(R(r * 2), 1.5 + Math.random() * 3, R(r * 2)), { opacity: 0.65, grow: 2 });
  }
  // 火炎放射: 噴射口から先端まで、太くなる炎の帯
  function flame(from, to) {
    const d = to.clone().sub(from), len = d.length();
    d.normalize();
    for (let i = 0; i < 18; i++) {
      const k = (i + Math.random()) / 18, p = from.clone().addScaledVector(d, k * len);
      p.y += k * 0.6 + R(0.6 + k * 1.5);
      const v = V(d.x * 12 + R(4), 1.5 + R(2), d.z * 12 + R(4)), size = 0.9 + k * 3.2;
      puff(p, i % 3 ? 0xe8540f : 0xff9a20, size, 0.3 + Math.random() * 0.2, v, { opacity: 0.85, grow: 0.8 });
      if (i % 2) puff(p, 0xffd860, size * 0.6, 0.25, v.clone(), { add: true, grow: 0.8 });
    }
    puff(to.clone(), 0x241c16, 2, 1.4, V(R(1), 2.5, R(1)), { opacity: 0.45, grow: 2.2 });
    light(from.clone().addScaledVector(d, 6), 2);
  }
  // キャニスター弾: 砲口から円すいに散る弾の筋と、前に広がる煙
  function canister(from, dir, range) {
    for (let i = 0; i < 40; i++) {
      const k = (i + Math.random()) / 40, p = from.clone().addScaledVector(dir, k * range), w = 0.3 + k * range * 0.11;
      p.x += R(w); p.y += R(w * 0.5); p.z += R(w);
      puff(p, i % 4 ? 0xd8d4cc : 0xffd860, i % 4 ? 0.5 + k * 1.6 : 0.6, 0.18 + Math.random() * 0.25, V(dir.x * 30, R(1), dir.z * 30), i % 4 ? { opacity: 0.6, grow: 1.4 } : { add: true });
    }
    light(from.clone().addScaledVector(dir, 3), 2);
  }
  // ジェット噴射: 噴射口の青白い炎と、前へ吹き飛ぶ砂ぼこり
  function jet(from, to) {
    const d = to.clone().sub(from), len = d.length();
    d.normalize();
    for (let i = 0; i < 8; i++) puff(from.clone().addScaledVector(d, i * 0.5), i < 4 ? 0x9fd0ff : 0xffb060, 1.2, 0.18, V(d.x * 30 + R(3), R(2), d.z * 30 + R(3)), { add: true, grow: 3 });
    for (let i = 0; i < 12; i++) {                          // 0.25秒ごとに呼ぶので、1回は少なめ
      const k = Math.random(), p = from.clone().addScaledVector(d, k * len);
      p.y = TK.world.height(p.x, p.z) + 0.6;
      puff(p, i % 4 ? 0xbcae92 : 0xe4ddd0, 1.5 + k * 2.5, 0.9 + Math.random() * 0.8, V(d.x * 16 + R(8), 2 + Math.random() * 4, d.z * 16 + R(8)), { opacity: 0.55, grow: 2.2 });
    }
    light(from.clone(), 4);
  }
  // 燃えている車両の炎と黒煙
  function burning(pos) {
    const p = pos.clone().add(V(R(3), 1.6 + Math.random(), R(3)));
    puff(p, 0xe8540f, 2.4, 0.45, V(R(1), 3, R(1)), { opacity: 0.9, grow: 0.6 }); puff(p.clone(), 0xffd050, 1.2, 0.3, V(R(1), 3, R(1)), { add: true });
    if (Math.random() < 0.3) puff(pos.clone().add(V(R(1), 2.4, R(1))), 0x1e1a17, 1.4, 1.6, V(R(1), 3, R(1)), { opacity: 0.5, grow: 2 });
  }
  function smoke(pos) { puff(pos.clone().add(V(R(1), 0, R(1))), 0x2b2723, 1.5, 3, V(R(0.8), 2.2 + Math.random(), R(0.8)), { opacity: 0.6, grow: 2.4 }); }
  function dust(pos, color) { puff(pos, color, 1.0, 0.9, V(R(1), 0.7, R(1)), { opacity: 0.35, grow: 2.5 }); }

  // 対戦車ミサイル: 胴体と噴射炎。煙の尾は進んだ距離ごとに置く。自分の弾は照準の先を隠さないよう薄く短く
  function missile(s) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(mslGeo, mslMat));
    const fire = new THREE.Sprite(flameMat);
    fire.position.z = -0.75; fire.scale.setScalar(0.9); g.add(fire);
    g.userData = { last: s.pos.clone(), start: s.pos.clone(), fire };
    return g;
  }
  function trail(m, s) {
    const own = s.from && s.from.isPlayer, last = m.userData.last, gap = own ? 3.5 : 2;
    const close = own && m.userData.start.distanceTo(s.pos) < 40;       // 撃った直後は、照準の先の目標を覆わない
    m.userData.fire.scale.setScalar((close ? 0.6 : own ? 1.3 : 2.4) + Math.random() * 0.5);
    for (let d = last.distanceTo(s.pos); d >= gap; d -= gap) {
      last.lerp(s.pos, gap / d);
      if (close) continue;
      puff(last.clone(), 0xe4e0d6, own ? 0.6 : 1, own ? 0.9 : 2.4, V(R(0.4), 0.3, R(0.4)), { opacity: own ? 0.4 : 0.65, grow: own ? 1.6 : 2.4 });
    }
  }
  function update(dt, shells) {
    fancyUpdate(dt);
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i]; b.age += dt;
      if (b.age >= b.life) { scene.remove(b.m); b.m.material.dispose(); beams.splice(i, 1); continue; }
      b.m.material.opacity = b.op * (1 - b.age / b.life);
    }
    if (flash && flash.intensity > 0) { flashT += dt; flash.intensity = Math.max(0, flash.intensity * Math.pow(0.0005, dt) - dt * 2); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      if (p.age >= p.life) { scene.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
      const k = p.age / p.life;
      p.v.y -= p.g * dt; p.v.multiplyScalar(Math.pow(0.35, dt));
      p.s.position.addScaledVector(p.v, dt);
      p.s.scale.setScalar(p.size * (1 + p.grow * k));
      p.s.material.opacity = p.o * (1 - k * k);
    }
    const live = new Set(shells);
    for (const s of shells) {
      let m = tracers.get(s);
      const emg = s.from && s.from.spec && s.from.spec.emg, pl = s.from && s.from.spec && s.from.spec.sp === 'plasma';
      if (s.atgm || s.guide || !s.train && s.from && s.from.spec && s.from.spec.atgm && !s.from.stash) {
        if (!m) { m = missile(s); tracers.set(s, m); scene.add(m); }
        m.position.copy(s.pos); m.lookAt(s.pos.clone().add(s.vel)); trail(m, s);
        continue;
      }
      if (!m) { m = new THREE.Mesh(tracerGeo, emg ? emgMat : tracerMat); if (emg) m.scale.set(2.5, 2.5, 5); tracers.set(s, m); scene.add(m); }
      m.position.copy(s.pos); m.lookAt(s.pos.clone().add(s.vel));
      if (s.rocket) { m.scale.set(2, 2, 0.7); puff(s.pos.clone(), 0xffb060, 0.7, 0.1, null, { add: true }); puff(s.pos.clone(), 0xd8d4cc, 0.8, 0.9, null, { opacity: 0.55 }); }
      if (emg) puff(s.pos.clone(), 0x66ccff, 1.3, 0.35, null, { add: true, opacity: 0.8 });   // 青白い尾
      if (pl) { m.visible = false; puff(s.pos.clone(), 0xffe0ff, 1.6, 0.06, null, { add: true }); puff(s.pos.clone(), 0xb050ff, 1.4, 0.3, null, { add: true, opacity: 0.8 }); }      // プラズマ弾は光の玉
      // 大口径の榴弾は口径に合わせて太く見せる（380mm は煙の尾も引く）
      if (s.from && TK.HE.table[s.from.id]) {
        const k = s.from.spec.cal / 75; m.scale.set(k, k, Math.max(1, k * 0.6));
        if (s.from.spec.cal >= 300) puff(s.pos.clone(), 0xded8cc, 1.1, 0.8, null, { opacity: 0.55 });
      }
      // 要塞砲と列車の弾は太く、煙の尾を引く（どこから撃たれたか分かるように）
      if (s.from && s.from.spec && (s.from.spec.foe === 'fort' || s.from.spec.foe === 'train')) { m.scale.set(4, 4, 2); puff(s.pos.clone(), 0xffb060, 1.6, 0.12, null, { add: true }); puff(s.pos.clone(), 0xded8cc, 0.9, 0.7, null, { opacity: 0.55 }); }
    }
    for (const [s, m] of tracers) if (!live.has(s)) { scene.remove(m); tracers.delete(s); }
  }
  function clear() {
    for (const p of parts) { scene.remove(p.s); p.s.material.dispose(); }
    parts.length = 0;
    for (const m of tracers.values()) scene.remove(m);
    tracers.clear();
    for (const b of beams) { scene.remove(b.m); b.m.material.dispose(); }
    beams.length = 0;
    for (const o of scars) { scene.remove(o); o.geometry.dispose(); }
    for (const r of rings) { scene.remove(r.m); r.m.material.dispose(); }
    for (const c of chunks) scene.remove(c.m);
    rings.length = chunks.length = later.length = 0;
    scars.length = 0; if (flash) flash.intensity = 0;
  }
  return { init, flame, canister, jet, burning, muzzle, emg, beam, plasma, meltdown, overheat, nova, impact, explode, destroy, setFancy, fancy: () => fancy, burst, smoke, dust, update, clear, puff, count: () => parts.length };
})();

TK.audio = (function () {
  let ctx = null, master = null, noise = null, engine = null, muted = false, music = null, mood = 'menu', seOut = null, bgmOut = null;
  // 音量（0〜100）。端末に覚えておく
  const vol = { bgm: 50, se: 50 };
  try { const s = JSON.parse(localStorage.getItem('tk-vol')) || {}; for (const k in vol) if (s[k] >= 0 && s[k] <= 100 && (s.v || +s[k] !== 100)) vol[k] = +s[k]; } catch (e) {}   // 版の印が無い保存の 100 は、初期値のまま残った分
  const amp = k => (vol[k] / 100) ** 2;                      // 耳の感じ方に合わせて二乗
  // ウィンドウを離れている間（別のウィンドウ・隠れたタブ）とミュート中は、音の計算ごと止める。
  //  裏で作り続けると計算が間に合わず、ブツブツ鳴る。止めている間の効果音はためない（戻った時にまとめて鳴るため）
  let blurred = false;
  const off = () => muted || blurred || document.hidden;
  function wake() {
    if (!ctx) return;
    // suspend と resume は後から効くので、今の state は見ないで、望む方を毎回頼む
    (off() ? ctx.suspend() : ctx.resume()).catch(() => {});
  }
  window.addEventListener('blur', () => { blurred = true; wake(); });
  window.addEventListener('focus', () => { blurred = false; wake(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && document.hasFocus()) blurred = false; wake(); });
  function unlock() {
    if (ctx) { wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // 頼んだ後でずれた時（割り込みの後に自動で再開した、など）は直す
    ctx.onstatechange = () => { if ((ctx.state === 'running') === off()) wake(); };
    // 曲と効果音は別々に音を整えてから音量を掛ける（整える前に掛けると、下げても大きい音があまり小さくならない）
    const line = k => { const c = ctx.createDynamicsCompressor(), g = ctx.createGain(); g.gain.value = amp(k); c.connect(g); g.connect(ctx.destination); return { in: c, out: g }; };
    const se = line('se'), bgm = line('bgm');
    master = se.in; seOut = se.out; bgmOut = bgm.out;
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // エンジン音
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 42;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
    const g = ctx.createGain(); g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(master); o.start();
    engine = { o, g };
    build();
    // BGM。少し先の分まで並べておく
    if (TK.music) {
      music = TK.music.mix(ctx, bgm.in); music.play(mood); music.mute(muted);
      setInterval(() => { if (!document.hidden && ctx.state === 'running') music.fill(ctx.currentTime + 1.5); }, 100);
    }
    wake();
  }
  // 砲声・着弾・爆発（js/sfx.js）。最初の操作の後で1つずつ作る。出来る前は今までの雑音の音で代える
  const SAMPLE_GAIN = { cannon_s: 0.28, cannon_m: 0.32, cannon_l: 0.38, pen: 0.45, ric: 0.38, ground: 0.28, explode: 0.45, auto: 0.3, tink: 0.3, shell: 0.45 }, VOICES = 20, PER_SOUND = 4;
  const samples = {};
  let building = false, dropped = 0, motion = null;
  const lastAt = {};
  function build() {
    if (building || !TK.sfx) return;
    building = true;
    const names = TK.sfx.names.concat(TK.sfx.loops), next = () => {
      const name = names.shift();
      if (!name) return;
      try {      // 1つ失敗しても、残りは作る（作れなかった音は今までの雑音で鳴る）
        const x = TK.sfx.make(name, ctx.sampleRate), b = ctx.createBuffer(1, x.length, ctx.sampleRate);
        b.getChannelData(0).set(x); samples[name] = b;
        if (!motion && samples.motor && samples.track) { motion = TK.sfx.drive(ctx, master, samples); engine.o.stop(); }      // 揃ったら、前のうなりと入れ替える（前の発振器は止める）
      } catch (e) { console.warn('効果音を作れません: ' + name, e); }
      setTimeout(next, 30);
    };
    setTimeout(next, 200);
  }
  // 鳴らせなかった（まだ作っていない）時だけ false。遠い音は小さくして、こもらせる
  //  枠がいっぱいの時は、古い音を止めて新しい音を鳴らす（発射や着弾は合図なので、無音にしない）
  const playing = [];      // 鳴っている音（古い順）
  const quietest = list => list.reduce((a, b) => b.v < a.v ? b : a);      // 同じ大きさなら古い方。自分の音（1）は最後まで残る
  function stop(p) {
    const t = ctx.currentTime;
    playing.splice(playing.indexOf(p), 1);
    p.g.gain.setTargetAtTime(0, t, 0.01); p.src.stop(t + 0.05); dropped++;
  }
  function sample(name, vol, rate, key) {
    const s = samples[name], tag = key || name;
    if (!s) return false;
    if (off() || vol < 0.02) return true;
    const t = ctx.currentTime;
    if (vol < 0.75 && t - (lastAt[tag] || -1) < 0.03) return true;      // 同じ瞬間の遠い同じ音は重ねない
    lastAt[tag] = t;
    const same = playing.filter(p => p.tag === tag);
    if (same.length >= PER_SOUND) stop(quietest(same));
    if (playing.length >= VOICES) stop(quietest(playing));
    const src = ctx.createBufferSource(), g = ctx.createGain(), v = Math.min(1, vol);
    src.buffer = s; src.playbackRate.value = (rate || 1) * (0.94 + Math.random() * 0.12);      // 毎回わずかに高さを変える
    g.gain.value = v * SAMPLE_GAIN[name];
    if (v < 0.9) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500 + v * v * 16000; src.connect(f); f.connect(g); }
    else src.connect(g);
    const p = { src, g, tag, v };
    g.connect(master); playing.push(p); src.onended = () => { const i = playing.indexOf(p); if (i >= 0) playing.splice(i, 1); }; src.start(t);
    return true;
  }
  // 画面を一度さわるまで音は出せないので、最初の操作でメニューの曲を始める
  for (const e of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(e, () => { blurred = false; unlock(); }, true);      // 操作があれば、戻ってきている（focus が来ない環境もある）
  let mgAt = 0;
  function flame(vol) { if (!ctx || ctx.currentTime - flameAt < 0.2) return; flameAt = ctx.currentTime; burst(0.3 * vol, 500, 0.3, 'lowpass'); }
  let flameAt = 0;
  function mg(vol) { if (!ctx || vol < 0.02) return; if (vol < 1) { if (ctx.currentTime - mgAt < 0.07) return; mgAt = ctx.currentTime; } if (!sample('auto', vol)) burst(0.28 * vol, 1500, 0.06, 'bandpass'); }
  function burst(vol, freq, dur, type) {
    if (!ctx || off() || vol < 0.02) return;
    const s = ctx.createBufferSource(); s.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain(), t = ctx.currentTime;
    g.gain.setValueAtTime(Math.min(1, vol), t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur);
  }
  let rotorAt = 0;
  function rotor(vol) { if (!ctx || ctx.currentTime - rotorAt < 0.09) return; rotorAt = ctx.currentTime; burst(0.55 * vol, 190, 0.075); }
  // 装甲列車のディーゼルのうなり（短く重ねて鳴らす）・継ぎ目の音・警笛
  function diesel(v) { burst(0.4 * v, 110, 0.17); burst(0.12 * v, 320, 0.09, 'bandpass'); }
  function clack(v) { burst(0.3 * v, 1300, 0.05, 'bandpass'); burst(0.4 * v, 220, 0.09); }
  function horn(v) {
    if (!ctx || off() || v < 0.02) return;
    const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 1700; f.connect(g); g.connect(master);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.11 * Math.min(1, v), t + 0.08); g.gain.setValueAtTime(0.11 * Math.min(1, v), t + 0.75); g.gain.linearRampToValueAtTime(0.001, t + 1.15);
    for (const hz of [311, 392, 466]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * 0.93, t); o.frequency.linearRampToValueAtTime(hz, t + 0.15); o.connect(f); o.start(t); o.stop(t + 1.2); }
  }
  // 短い通知音（演出）。freqs の音を step 秒ずつずらして鳴らす
  function chime(freqs, step, len) {
    if (!ctx || off() || !seOut) return;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * step;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g); g.connect(seOut); o.start(t); o.stop(t + len);
    });
  }
  return {
    chime, dropped: () => dropped,
    unlock, mg, flame, rotor, diesel, clack, horn,
    // cal: 口径（mm）。音の大きさ・高さが変わる
    cannon: (v, cal) => { if (!sample(cal && cal < 60 ? 'cannon_s' : cal >= 110 ? 'cannon_l' : 'cannon_m', v)) { burst(v * 0.9, 700, 0.55); burst(v * 0.6, 160, 1.3); } },
    boom: v => { if (!sample('explode', v)) { burst(v, 420, 1.6); burst(v * 0.7, 90, 2.0); } },
    // 着弾: 貫いた・弾かれた・外れて地面。clang・thud は機関砲などの小さな弾と、ぶつかった音
    // 榴弾・曲射が地面で炸裂した（車両が壊れた音 boom とは別）
    blast: (v, rate) => { if (!sample('shell', v, rate)) { burst(v, 420, 1.6); burst(v * 0.7, 90, 2.0); } },      // rate: 大きな砲弾ほど低く
    pen: v => { if (!sample('pen', v)) { burst(v * 0.7, 2400, 0.22, 'bandpass'); burst(v * 0.4, 500, 0.3); } },
    ric: v => { if (!sample('ric', v)) { burst(v * 0.7, 2400, 0.22, 'bandpass'); burst(v * 0.4, 500, 0.3); } },
    ground: v => { if (!sample('ground', v)) burst(v * 0.5, 300, 0.45); },
    tink: v => { if (!sample('tink', v)) { burst(v * 0.7, 2400, 0.22, 'bandpass'); burst(v * 0.4, 500, 0.3); } },
    // 敵の大きな砲の腹に響く発射音
    // ロケットが1発ずつ飛び出す音
    rocket: v => { burst(v * 0.6, 1600, 0.5, 'bandpass'); burst(v * 0.35, 300, 0.4); },
    // ミサイルの飛ぶ音（近いほど大きく。pan は -1（左）〜1（右））
    hiss(v, pan) {
      if (!ctx || off() || v < 0.02) return;
      if (music) music.duck(0.4);
      const s = ctx.createBufferSource(); s.buffer = noise;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 1.4;
      const g = ctx.createGain(), t = ctx.currentTime;
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(Math.min(1, v) * 0.5, t + 0.05); g.gain.linearRampToValueAtTime(0.001, t + 0.24);
      s.connect(f); f.connect(g);
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
      s.start(t, Math.random()); s.stop(t + 0.25);
    },
    rail: v => { burst(v, 3200, 0.12, 'bandpass'); burst(v * 0.9, 1400, 0.35, 'bandpass'); burst(v * 0.8, 120, 1.1); },
    heavy: v => { if (!sample('cannon_l', v, 0.75, 'heavy')) { burst(v, 260, 1.4); burst(v * 0.9, 70, 2.2); burst(v * 0.5, 1200, 0.18, 'bandpass'); } },
    // 落ちてくる砲弾の音。dur 秒かけて高い音から下がり、大きくなる。pan は -1（左）〜1（右）
    whistle(dur, vol, pan) {
      if (!ctx || off() || vol < 0.02) return;
      if (music) music.duck(dur);
      if (motion) motion.duck(ctx.currentTime + dur);
      TK.sfx.whistle(ctx, master, noise, ctx.currentTime, dur, vol, pan);
    },
    clang: v => { burst(v * 0.7, 2400, 0.22, 'bandpass'); burst(v * 0.4, 500, 0.3); },
    thud: v => burst(v * 0.5, 300, 0.45),
    engine(level, tracked) {
      if (!engine) return;
      const t = ctx.currentTime;
      if (motion) { motion.set(level, t, muted, tracked); engine.g.gain.setTargetAtTime(0, t, 0.1); return; }
      engine.o.frequency.setTargetAtTime(38 + level * 40, t, 0.1);
      engine.g.gain.setTargetAtTime(muted || level < 0 ? 0 : 0.07 + level * 0.08, t, 0.1);
    },
    bgm(name) { mood = name; if (music) music.play(name); },
    volume(k) { return vol[k]; },
    setVolume(k, v) {
      vol[k] = Math.max(0, Math.min(100, +v || 0));
      const out = k === 'bgm' ? bgmOut : seOut;
      if (out) out.gain.setTargetAtTime(amp(k), ctx.currentTime, 0.03);
      try { localStorage.setItem('tk-vol', JSON.stringify(Object.assign({ v: 2 }, vol))); } catch (e) {}
    },
    toggle() { muted = !muted; if (music) music.mute(muted); wake(); return !muted; }
  };
})();
