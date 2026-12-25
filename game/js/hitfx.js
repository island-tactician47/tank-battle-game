// 戦車戦 - 被弾の手応え（弾痕・撃破後の炎と煙・吹き飛ぶ砲塔）。見た目だけで、勝敗や判定は combat.js
window.TK = window.TK || {};

TK.hitfx = (function () {
  const V3 = THREE.Vector3, Q = THREE.Quaternion, PARTS = ['hull', 'turret', 'gun', 'barrel'];
  const MAX_MARKS = 10, WRECK_PARTS = 260;      // 粒は全体で 420 まで。残骸は 260 を超えたら出さず、発砲や着弾の分を残す
  let geo = null, mats = null;

  // 弾痕の絵。貫通=穴と焦げ、浅い=へこみ、跳弾=こすった筋（横長に使う）
  function paint(kind) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const dot = (r, color, jag) => {
      g.fillStyle = color; g.beginPath();
      for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, k = r * (1 - jag * ((i * 7) % 5) / 5); g.lineTo(32 + Math.cos(a) * k, 32 + Math.sin(a) * k); }
      g.fill();
    };
    if (kind === 'pen') { dot(31, 'rgba(20,16,12,.55)', 0.45); dot(17, 'rgba(176,170,158,.95)', 0.3); dot(12, '#070605', 0.2); }
    else if (kind === 'partial') { dot(24, 'rgba(25,20,15,.5)', 0.4); dot(13, 'rgba(160,154,142,.9)', 0.3); dot(7, 'rgba(40,34,28,.95)', 0.2); }
    else {
      const gr = g.createLinearGradient(0, 0, 64, 0);
      gr.addColorStop(0, 'rgba(190,184,170,0)'); gr.addColorStop(0.3, 'rgba(205,200,188,.95)'); gr.addColorStop(1, 'rgba(60,52,44,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(32, 32, 31, 9, 0, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  }

  // 車両の表示を今の位置・向きに合わせる（出来事は画面の更新より先に届く）
  function sync(v, t) {
    v.root.position.copy(t.pos); v.root.quaternion.copy(t.quat);
    if (!v.toss) TK.models.lay(v, t.ty, t.pitch, TK.models.fixedHouse(t.id));
    v.root.updateMatrixWorld(true);
  }

  // 当たった場所に跡を残す。判定の箱は装甲の表面とずれるので、弾の向きにたどって実際の面に貼る
  function mark(v, t, r) {
    if (!r.point || !r.way) return;
    if (!geo) { geo = new THREE.PlaneGeometry(1, 1); mats = { pen: paint('pen'), partial: paint('partial'), bounce: paint('bounce') }; }
    sync(v, t);
    const meshes = v.meshes.slice(0, 3), saved = meshes.map(m => m.geometry);
    if (v.p.near) meshes.forEach((m, i) => { m.geometry = v.p.near[PARTS[i]]; });           // 跡は近くで見るので、細かい形に合わせる
    const ray = new THREE.Raycaster(r.point.clone().addScaledVector(r.way, -3), r.way, 0, 6);
    const hit = ray.intersectObjects(meshes, false)[0];
    meshes.forEach((m, i) => { m.geometry = saved[i]; });
    if (!hit) return;                                                                         // 面が見つからなければ何も付けない
    const m = hit.object, inv = m.getWorldQuaternion(new Q()).invert(), way = r.way.clone().applyQuaternion(inv);
    const n = hit.face.normal.clone(); if (n.dot(way) > 0) n.negate();
    const x = way.clone().addScaledVector(n, -way.dot(n));
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0).addScaledVector(n, -n.x);
    x.normalize();
    const y = n.clone().cross(x), d = new THREE.Mesh(geo, mats[r.kind]);
    d.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n));
    d.position.copy(m.worldToLocal(hit.point.clone())).addScaledVector(n, 0.02);
    const size = 0.16 + (r.cal || 75) * 0.0022;
    d.scale.set(r.kind === 'bounce' ? size * 2 : size, size, 1);
    d.renderOrder = 1; d.visible = v.detailed;
    m.add(d);
    (v.marks || (v.marks = [])).push(d);
    while (v.marks.length > MAX_MARKS) { const old = v.marks.shift(); old.parent.remove(old); }
  }

  // 撃破: 燃え始める。t.turretOff なら砲塔が飛ぶ
  function kill(v, t) {
    v.burn = 0;
    if (!t.turretOff) return;
    sync(v, t);
    const k = () => Math.random() - 0.5, side = Math.random() * Math.PI * 2, far = 2.6 + Math.random() * 1.4;   // 車体に重ならない所まで飛ばす
    v.toss = {
      pos: v.turret.getWorldPosition(new V3()), quat: v.turret.getWorldQuaternion(new Q()),
      vel: new V3(Math.cos(side) * far, 7 + Math.random() * 2, Math.sin(side) * far), axis: new V3(k(), k() * 0.4, k()).normalize(), rate: 2 + Math.random() * 3,
      flip: Math.random() < 0.4, done: false
    };
  }
  function fly(v, dt, FX) {
    const s = v.toss;
    s.vel.y -= 9.8 * dt; s.pos.addScaledVector(s.vel, dt);
    s.quat.premultiply(new Q().setFromAxisAngle(s.axis, s.rate * dt));
    const floor = TK.world.height(s.pos.x, s.pos.z) + (s.flip ? v.p.th : 0.1);              // 裏返しは砲塔の高さのぶん原点が上になる
    if (s.vel.y < 0 && s.pos.y <= floor) {
      s.done = true; s.pos.y = floor;
      const yaw = new Q().setFromAxisAngle(new V3(0, 1, 0), Math.random() * Math.PI * 2);
      s.quat.copy(yaw).multiply(new Q().setFromEuler(new THREE.Euler((s.flip ? Math.PI : 0) + (Math.random() - 0.5) * 0.2, 0, (Math.random() - 0.5) * 0.35)));
      for (let i = 0; i < 6; i++) FX.dust(s.pos.clone().add(new V3((Math.random() - 0.5) * 3, 0.3 - (s.flip ? v.p.th : 0), (Math.random() - 0.5) * 3)), 0x8a7656);
    }
    v.turret.position.copy(v.root.worldToLocal(s.pos.clone()));
    v.turret.quaternion.copy(v.root.quaternion).invert().multiply(s.quat);
  }

  // 毎フレーム。tick は粒を出す間隔が来たとき true。far はカメラからの距離
  function update(v, t, dt, tick, far) {
    if (v.marks) for (const d of v.marks) d.visible = v.detailed || (!v.p.near && far < 60);   // 細かい形が無い車両・1ファイル版は距離で決める
    if (!t.dead) return;
    const FX = TK.fx;
    if (v.toss && !v.toss.done) { v.root.updateMatrixWorld(true); fly(v, dt, FX); }
    v.burn = (v.burn || 0) + dt;
    if (!tick || far > 220 || FX.count() > WRECK_PARTS) return;
    const k = () => Math.random() - 0.5, at = new V3(t.pos.x + k() * 1.2, t.pos.y + v.p.deck, t.pos.z + k() * 1.2), age = v.burn;
    if (age < 20) {
      const s = 1 - age / 30;
      // 明るい地面でも見えるように、濃い色の炎の芯と、光る炎を重ねる
      FX.puff(at, 0xe8560f, (1.3 + Math.random() * 0.9) * s, 0.4 + Math.random() * 0.4, new V3(k(), 2 + Math.random() * 2, k()), { opacity: 0.95, grow: 0.3 });
      if (Math.random() < 0.7) FX.puff(at, 0xffc040, (0.7 + Math.random() * 0.7) * s, 0.3 + Math.random() * 0.3, new V3(k(), 2.5 + Math.random() * 2, k()), { add: true, grow: 0.2 });
      if (Math.random() < 0.35) FX.puff(at, 0x17140f, 1.6, 3.5, new V3(k(), 3 + Math.random(), k()), { opacity: 0.7, grow: 2.6 });
    } else if (Math.random() < (age < 50 ? 0.25 : 0.07)) FX.smoke(at);
  }
  return { mark, kill, update, sync };
})();
