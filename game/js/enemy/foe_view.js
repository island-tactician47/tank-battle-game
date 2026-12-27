// 戦車戦 - 特別な敵の予告の絵。自走砲の飛んでくる砲弾（落ちる所の印は出さない）と、装甲列車の線路
window.TK = window.TK || {};

TK.foeView = (function () {
  const V3 = THREE.Vector3;
  const shots = new Map();
  let scene = null, glowTex = null;
  const ballMat = new THREE.MeshBasicMaterial({ color: 0xffd060, fog: false }), ballGeo = new THREE.SphereGeometry(0.5, 10, 8);
  const point = s => new V3(s.x, TK.world.height(s.x, s.z), s.z);
  // 弾のまわりの光（遠くても点として見える）
  function glow() {
    if (!glowTex) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      r.addColorStop(0, 'rgba(255,240,190,1)'); r.addColorStop(0.35, 'rgba(255,140,40,0.8)'); r.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      glowTex = new THREE.CanvasTexture(c);
    }
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    m.scale.setScalar(4.5);
    return m;
  }
  function dropShot(v) { scene.remove(v.ball, v.glow); v.glow.material.dispose(); }
  // 線路: 地面に沿ったレール2本と枕木
  let rails = null;
  function layRails(z) {
    const W = TK.world, H = W.HALF, g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1);
    const tie = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: 0x4a3626 }), Math.floor(H * 2 / 1.2));
    const rail = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: 0x6e6a66 }), Math.floor(H) * 2);
    const m = new THREE.Object3D();
    for (let i = 0; i < tie.count; i++) {
      const x = -H + i * 1.2;
      m.position.set(x, W.height(x, z) + 0.08, z); m.rotation.set(0, 0, 0); m.scale.set(0.34, 0.14, 2.6); m.updateMatrix(); tie.setMatrixAt(i, m.matrix);
    }
    for (let i = 0; i < rail.count; i++) {
      const k = i >> 1, x0 = -H + k * 2, side = i % 2 ? 0.72 : -0.72, a = W.height(x0, z + side), b = W.height(x0 + 2, z + side);
      m.position.set(x0 + 1, (a + b) / 2 + 0.2, z + side); m.rotation.set(0, 0, Math.atan2(b - a, 2)); m.scale.set(Math.hypot(2, b - a) + 0.04, 0.12, 0.09); m.updateMatrix(); rail.setMatrixAt(i, m.matrix);
    }
    tie.frustumCulled = rail.frustumCulled = false;               // 範囲が原点の箱1つ分なので、切り捨てると線路ごと消える
    g.add(tie, rail); g.userData.z = z;
    return g;
  }
  function dropRails() { scene.remove(rails); for (const c of rails.children) { c.material.dispose(); c.dispose(); } rails.children[0].geometry.dispose(); rails = null; }
  function clear() {
    if (!scene) return;
    for (const v of shots.values()) dropShot(v);
    if (rails) dropRails();
    shots.clear();
  }
  function update(sc, B) {
    scene = sc;
    if (B.train && !rails) { rails = layRails(B.train.z); scene.add(rails); }
    for (const s of B.arty) {
      if (s.t < 0) continue;
      const small = !!s.salvo;                       // 斉射の弾は小さく、煙も薄くする（数が多い）
      let v = shots.get(s);
      if (!v) { v = { ball: new THREE.Mesh(ballGeo, ballMat), glow: glow(), puff: 0, last: null }; shots.set(s, v); scene.add(v.ball, v.glow); }
      const u = Math.min(1, s.t / s.dur), ty = TK.world.height(s.x, s.z);
      v.ball.position.set(s.sx + (s.x - s.sx) * u, s.sy + (ty - s.sy) * u + Math.hypot(s.x - s.sx, s.z - s.sz) * 0.6 * u * (1 - u), s.sz + (s.z - s.sz) * u);
      v.glow.position.copy(v.ball.position);
      if (small) { v.ball.scale.setScalar(0.6); v.glow.scale.setScalar(2.6); }
      // 白い煙の尾。弾の通った跡が残るので、どこから来てどこへ落ちるかが分かる
      if (s.t >= v.puff) {
        v.puff = s.t + (small ? 0.12 : 0.07);
        const from = v.last || v.ball.position;
        const n = small ? 1 : 2;
        for (let k = 0; k < n; k++) TK.fx.puff(from.clone().lerp(v.ball.position, (k + 1) / n), 0xf2eee6, small ? 0.9 : 1.1, small ? 0.8 : 1.1, null, { opacity: 0.6, grow: 1.8 });
        v.last = v.ball.position.clone();
      }
    }
    for (const [s, v] of shots) if (!B.arty.includes(s)) { dropShot(v); shots.delete(s); }
  }
  // 撃った所の大きな火と煙
  function launch(FX, pos) {
    FX.puff(pos.clone(), 0xffc060, 7, 0.25, null, { add: true });
    for (let i = 0; i < 14; i++) FX.puff(pos.clone().add(new V3((Math.random() - 0.5) * 3, i * 0.45, (Math.random() - 0.5) * 3)), 0xe6e0d2, 2.6, 2.4 + Math.random(), new V3((Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2), { opacity: 0.7, grow: 2.2 });
  }
  // 斉射の1発分の発射煙
  function rocket(FX, pos) {
    FX.puff(pos.clone(), 0xffb050, 3, 0.15, null, { add: true });
    for (let i = 0; i < 3; i++) FX.puff(pos.clone().add(new V3((Math.random() - 0.5) * 2, -i * 0.3, (Math.random() - 0.5) * 2)), 0xe6e0d2, 1.8, 1.6, new V3((Math.random() - 0.5) * 3, 0.5, (Math.random() - 0.5) * 3), { opacity: 0.6, grow: 2.2 });
  }
  // 大口径の自走砲の弾か（大和やドーラの砲撃は前のまま）
  const big = s => !!(s.from && s.from.spec && s.from.spec.arty && (s.r || s.from.spec.arty.r) >= 8.5);
  function boom(FX, s) {
    const p = point(s);
    if (s.salvo) { FX.impact(p, 'ground'); FX.puff(p.clone().add(new V3(0, 1.2, 0)), 0xff9a30, 4.5, 0.3, null, { add: true }); return; }
    if (big(s)) FX.burst(p, s.r); else FX.explode(p.clone());      // カールや 240mm は爆風の半径に合わせて大きく
    for (let i = 0; i < 6; i++) FX.impact(p.clone().add(new V3((Math.random() - 0.5) * s.r, 0.2, (Math.random() - 0.5) * s.r)), 'ground');
  }
  return { update, clear, boom, big, launch, rocket, point };
})();
