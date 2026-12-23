// 戦車戦 - VS大和モード: 艦・主砲の予告の円・副砲と機銃の曳光・水柱と、上の耐久表示
//  game.js が mode 'raid' のときだけ呼ぶ
window.TK = window.TK || {};

TK.raidView = (function () {
  const V3 = THREE.Vector3, W = TK.world, FX = TK.fx, R = TK.raid;
  let scene = null, ship = null, boss = null, rings = [], lines = null, bar = null, smokeT = 0;
  const ringGeo = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
  const fillGeo = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0.25, depthWrite: false, fog: false });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, fog: false });

  // ---- 始めと終わり
  function attach(sc, b) {
    detach();
    scene = sc; boss = b;
    ship = TK.ship.create(b.spec);
    scene.add(ship.root);
    lines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat); lines.frustumCulled = false; scene.add(lines);
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'bossHud';
      bar.innerHTML = '<div class="name"></div><div class="hp"><i></i></div><div class="parts"></div>';
      document.getElementById('hud').appendChild(bar);
    }
    bar.hidden = false;
    bar.querySelector('.name').textContent = b.spec.name;
  }
  function detach() {
    if (ship && scene) scene.remove(ship.root);
    for (const r of rings) { scene.remove(r.ring, r.fill); }
    if (lines && scene) { scene.remove(lines); lines.geometry.dispose(); }
    ship = null; boss = null; rings = []; lines = null;
    if (bar) bar.hidden = true;
  }

  // ---- 出来事
  const P = (x, y, z) => new V3(x, y, z), rnd = k => (Math.random() - 0.5) * k;
  function impact(pos, kind) {
    if (kind === 'big') {
      FX.explode(pos);
      for (let i = 0; i < 18; i++) FX.puff(pos.clone().add(P(rnd(10), 1, rnd(10))), 0x7d6a4c, 5 + Math.random() * 6, 2 + Math.random() * 2, P(rnd(14), 6 + Math.random() * 14, rnd(14)), { gravity: 6, opacity: 0.8 });
    } else if (kind === 'bigwater') {
      for (let i = 0; i < 26; i++) FX.puff(pos.clone().add(P(rnd(6), i * 1.4, rnd(6))), 0xe8f0f4, 5 + Math.random() * 5, 2.2 + Math.random() * 1.5, P(rnd(4), 10 + Math.random() * 16, rnd(4)), { gravity: 14, opacity: 0.85 });
    } else if (kind === 'water') {
      for (let i = 0; i < 8; i++) FX.puff(pos, 0xe8f0f4, 1.4 + Math.random(), 0.9 + Math.random() * 0.5, P(rnd(4), 5 + Math.random() * 6, rnd(4)), { gravity: 12, opacity: 0.8 });
    } else FX.impact(pos, kind);
  }
  // 主砲の発砲: 生きている砲塔の砲口に大きな炎と煙
  function mainFire(turrets) {
    if (!ship || !boss) return;
    for (const i of turrets) {
      const t = boss.spec.turrets[i], yaw = boss.heading + boss.turretYaw[i];
      const base = R.shipWorld(P(t.pos[0], t.pos[1] + 3.2, 0), boss.pos, boss.heading, new V3());
      const dir = P(Math.cos(yaw), 0.08, -Math.sin(yaw)).normalize();
      FX.muzzle(base.addScaledVector(dir, 24), dir, 9);
    }
  }

  // ---- 毎フレーム
  function update(dt, camera) {
    if (!ship || !boss) return;
    // 艦の位置と向き、沈むときは傾く
    ship.root.position.copy(boss.pos);
    ship.root.rotation.set(boss.sunk ? Math.min(0.35, boss.sinkT * 0.03) : 0, boss.heading, boss.sunk ? Math.min(0.12, boss.sinkT * 0.01) : 0, 'YXZ');
    ship.turrets.forEach((n, i) => { if (n) n.rotation.y = boss.turretYaw[i]; });
    // 壊れた部位から煙と火
    smokeT -= dt;
    if (smokeT <= 0) {
      smokeT = 0.15;
      for (const q of boss.parts) {
        if (!(q.dead || (q.kind === 'hull' && boss.hp < boss.hpMax * 0.5))) continue;
        const c = R.partCenter(q);
        if (q.kind === 'hull') c.add(P(rnd(120), 4, rnd(10)));
        FX.puff(c, 0x1e1b18, 9, 5, P(rnd(2), 6 + Math.random() * 4, rnd(2)), { opacity: 0.6, grow: 2.2 });
        if (Math.random() < 0.4) FX.puff(c, 0xff8a30, 4, 0.4, null, { add: true });
      }
    }
    // 予告の円: 時間が減るほど内側が埋まる
    const pts = [];
    for (const s of R.salvos) for (const q of s.pts) pts.push({ q, r: s.r, k: 1 - s.t / s.warn });
    while (rings.length < pts.length) {
      const ring = new THREE.Mesh(ringGeo, ringMat), fill = new THREE.Mesh(fillGeo, fillMat);
      ring.renderOrder = fill.renderOrder = 4; scene.add(ring, fill); rings.push({ ring, fill });
    }
    rings.forEach((r, i) => {
      const p = pts[i];
      r.ring.visible = r.fill.visible = !!p;
      if (!p) return;
      const y = p.q.y + 0.25;
      r.ring.position.set(p.q.x, y, p.q.z); r.ring.scale.setScalar(p.r);
      r.fill.position.set(p.q.x, y + 0.02, p.q.z); r.fill.scale.setScalar(p.r * Math.max(0.05, p.k));
    });
    // 副砲と機銃の曳光
    const v = [];
    for (const t of R.tracers) v.push(t.from.x, t.from.y, t.from.z, t.to.x, t.to.y, t.to.z);
    lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    // 耐久の表示
    const r = boss.hp / boss.hpMax;
    bar.querySelector('i').style.width = r * 100 + '%';
    bar.querySelector('.parts').innerHTML = boss.parts.filter(q => q.kind !== 'hull').map(q => '<span class="' + (q.dead ? 'dead' : '') + '">' + q.name + '</span>').join('');
  }
  // 小地図: 艦は戦場の外（沖）にいるので、上の縁に寄せて灰色の棒で出す
  function mini(ctx, X, Y, half) {
    if (!boss) return;
    const z = Math.min(boss.pos.z, half - 3), c = Math.cos(boss.heading), s = Math.sin(boss.heading);
    ctx.strokeStyle = boss.sunk ? 'rgba(120,120,120,.5)' : '#d8d8d8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(X(boss.pos.x - c * 60), Y(z + s * 60)); ctx.lineTo(X(boss.pos.x + c * 60), Y(z - s * 60)); ctx.stroke();
    ctx.fillStyle = 'rgba(255,80,60,.9)';
    for (const sv of R.salvos) for (const q of sv.pts) { ctx.beginPath(); ctx.arc(X(q.x), Y(q.z), 3, 0, 7); ctx.fill(); }
  }

  return { attach, detach, impact, mainFire, update, mini, get quality() { return ship ? ship.quality : ''; } };
})();
